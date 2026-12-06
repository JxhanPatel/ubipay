import { ethers } from 'ethers';

const ARCNAME_FALLBACK_LOOKUP: Record<string, string> = {
  'jxhan.arc': '0x742d35Cc6634C0532925a3b844Bc454e4438f44e',
};

const ARCNAME_PROTOCOL_REGISTRY_ADDRESS = '0x0000000000000000000000000000000000000000';
const hasLiveArcNameRegistry = !/^0x0{40}$/i.test(ARCNAME_PROTOCOL_REGISTRY_ADDRESS);

const reverseLookupCache = new Map<string, string | null>();
const forwardLookupCache = new Map<string, string>();

export const clearArcNameCache = (): void => {
  reverseLookupCache.clear();
  forwardLookupCache.clear();
};

const ARCNAME_REGISTRY_ABI = [
  'function resolve(string identifier) view returns (address)',
  'function getAddress(string identifier) view returns (address)',
  'function getPrimaryAddress(address account) view returns (address)',
];

const getLiveRegistryResolver = (provider: ethers.Provider) => {
  return new ethers.Contract(ARCNAME_PROTOCOL_REGISTRY_ADDRESS, ARCNAME_REGISTRY_ABI, provider);
};

// Reverse ArcName lookup: attempt to resolve an .arc handle from an address.
// Tries the fallback registry first, then the live registry's getPrimaryAddress or reverse.
export const resolveArcNameReverse = async (address: string, provider: ethers.Provider): Promise<string | null> => {
  const checksum = ethers.getAddress(address);
  const cacheKey = checksum.toLowerCase();
  if (reverseLookupCache.has(cacheKey)) {
    return reverseLookupCache.get(cacheKey) ?? null;
  }

  // 1. Check fallback registry reverse lookup
  // Map of handle -> address; we look for the address value that matches
  const fallbackHandle = Object.entries(ARCNAME_FALLBACK_LOOKUP).find(
    ([, addr]) => ethers.getAddress(addr) === checksum,
  );
  if (fallbackHandle) {
    reverseLookupCache.set(cacheKey, fallbackHandle[0]);
    return fallbackHandle[0];
  }

  // 2. Try live registry reverse via getPrimaryAddress if the ABI supports it
  if (hasLiveArcNameRegistry) try {
    const registry = getLiveRegistryResolver(provider);
    try {
      const primaryAddress: string = await registry.getPrimaryAddress(checksum);
      if (primaryAddress && primaryAddress !== '0x0000000000000000000000000000000000000000') {
        // Look up the handle that maps to this primary address
        const handle = Object.entries(ARCNAME_FALLBACK_LOOKUP).find(
          ([, a]) => ethers.getAddress(a) === primaryAddress,
        );
        if (handle) {
          reverseLookupCache.set(cacheKey, handle[0]);
          return handle[0];
        }
      }
    } catch {
      // getPrimaryAddress not supported, continue
    }
  } catch {
    // Live registry unavailable, fall through
  }

  // 3. If there's a fallback but no reverse, return null
  reverseLookupCache.set(cacheKey, null);
  return null;
};

export const resolveArcName = async (identifier: string, provider: ethers.Provider): Promise<string> => {
  const input = String(identifier).trim();

  if (!input) {
    throw new Error('Enter a recipient address or ArcName handle.');
  }

  const looksLikeAddress = /^0x[a-fA-F0-9]{40}$/.test(input);
  if (looksLikeAddress) {
    return ethers.getAddress(input);
  }

  const normalizedLower = input.toLowerCase();
  if (!normalizedLower.endsWith('.arc')) {
    throw new Error('Enter a valid checksummed address or a handle ending in .arc.');
  }

  const fallbackAddress = ARCNAME_FALLBACK_LOOKUP[normalizedLower];
  if (fallbackAddress) {
    return ethers.getAddress(fallbackAddress);
  }

  if (forwardLookupCache.has(normalizedLower)) {
    return forwardLookupCache.get(normalizedLower)!;
  }

  if (!hasLiveArcNameRegistry) {
    throw new Error(`Unable to resolve ArcName handle "${input}". Supported handles include "jxhan.arc".`);
  }

  try {
    const registry = getLiveRegistryResolver(provider);
    const liveAddress = await registry.resolve(input);
    const normalizedResolvedAddress = typeof liveAddress === 'string' ? liveAddress : '';

    if (normalizedResolvedAddress && /^0x[a-fA-F0-9]{40}$/.test(normalizedResolvedAddress)) {
      const checksum = ethers.getAddress(normalizedResolvedAddress);
      forwardLookupCache.set(normalizedLower, checksum);
      return checksum;
    }
  } catch {
    // Fall through to the friendly user-facing error below.
  }

  throw new Error(`Unable to resolve ArcName handle "${input}". Supported handles include "jxhan.arc".`);
};
