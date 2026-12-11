import usdcSvg from '../../assets/usdc.svg';
import eurcSvg from '../../assets/eurc.svg';
import cirbtcSvg from '../../assets/cirbtc.svg';
import qdayLogo from '../../assets/qday.webp';
import arcLogo from '../../assets/arc.webp';
import usd8Logo from '../../assets/usd8.webp';

export const CHAIN_LOGO: Record<string, string> = {
  'arc-testnet': arcLogo,
  'aevum-testnet': qdayLogo,
};

export const ASSET_ICON_URLS: Record<string, string> = {
  USDC: usdcSvg,
  EURC: eurcSvg,
  cirBTC: cirbtcSvg,
  CIRBTC: cirbtcSvg,
  tQDAY: qdayLogo,
  tUSD8: usd8Logo,
};

export type AppScreenState =
  | 'setup'
  | 'unlock'
  | 'unlocking'
  | 'create-passcode'
  | 'confirm-passcode'
  | 'dashboard'; /* taste-skill-ignore: PIN-vault security state */

export type AssetOption = {
  key: string;
  symbol: string;
  balance: string;
  decimals: number;
};

export type AssetSelectorProps = {
  id: string;
  label: string;
  assets: AssetOption[];
  value: string;
  onChange: (key: string) => void;
};

export type BarcodeDetectorLike = {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
};

export type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike;
