/* On-chain integration for decay.md — viem via ESM CDN, no build step. */

import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  decodeEventLog,
  formatEther,
} from "https://esm.sh/viem@2.21.49";
import { mainnet } from "https://esm.sh/viem@2.21.49/chains";

export const DECAY_ADDRESS = "0x00000D7F6d91c6EBA776f79B782A58E77F2D701E";
export const RENDERER_ADDRESS = "0x307bFDF6cb7884D04C7CD112CFf048e999dCAd61";
export const CHAIN = mainnet;

export const ABI = [
  { type: "function", name: "MAX_SUPPLY", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "SHATTER_THRESHOLD", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalShattered", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "viewCount", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "uint256" }] },
  { type: "function", name: "hasMinted", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "tokenURI", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "string" }] },
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "uint256", name: "id" }], outputs: [] },
  { type: "function", name: "reveal", stateMutability: "nonpayable", inputs: [{ type: "uint256", name: "id" }], outputs: [] },
  {
    type: "event",
    name: "Revealed",
    inputs: [
      { name: "id", type: "uint256", indexed: true },
      { name: "viewer", type: "address", indexed: true },
      { name: "viewCount", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Shattered",
    inputs: [
      { name: "id", type: "uint256", indexed: true },
      { name: "viewCount", type: "uint256", indexed: false },
      { name: "finalSvg", type: "string", indexed: false },
    ],
  },
  {
    type: "event",
    name: "Transfer",
    inputs: [
      { name: "from", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "id", type: "uint256", indexed: true },
    ],
  },
];

export const publicClient = createPublicClient({
  chain: CHAIN,
  transport: http("https://ethereum-rpc.publicnode.com"),
});

export function walletClient() {
  if (!window.ethereum) throw new Error("no wallet");
  return createWalletClient({ chain: CHAIN, transport: custom(window.ethereum) });
}

export async function connect() {
  if (!window.ethereum) throw new Error("install a wallet (MetaMask, Rabby, etc.)");
  const [account] = await window.ethereum.request({ method: "eth_requestAccounts" });
  return account;
}

export async function currentAccount() {
  if (!window.ethereum) return null;
  const accounts = await window.ethereum.request({ method: "eth_accounts" });
  return accounts[0] ?? null;
}

export async function switchToMainnet() {
  if (!window.ethereum) return;
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x1" }] });
  } catch (e) { /* ignore */ }
}

export async function read(fn, args = []) {
  return publicClient.readContract({ address: DECAY_ADDRESS, abi: ABI, functionName: fn, args });
}

export async function stats() {
  const [totalSupply, totalShattered, maxSupply, threshold] = await Promise.all([
    read("totalSupply"),
    read("totalShattered"),
    read("MAX_SUPPLY"),
    read("SHATTER_THRESHOLD"),
  ]);
  return {
    totalSupply: Number(totalSupply),
    totalShattered: Number(totalShattered),
    maxSupply: Number(maxSupply),
    threshold: Number(threshold),
  };
}

export async function tokenInfo(id) {
  try {
    const [owner, views] = await Promise.all([
      read("ownerOf", [BigInt(id)]),
      read("viewCount", [BigInt(id)]),
    ]);
    return { id, owner, views: Number(views), exists: true };
  } catch (_) {
    return { id, owner: null, views: 0, exists: false };
  }
}

export async function mint(id, account) {
  const wallet = walletClient();
  await switchToMainnet();
  const hash = await wallet.writeContract({
    account,
    address: DECAY_ADDRESS,
    abi: ABI,
    functionName: "mint",
    args: [BigInt(id)],
  });
  return hash;
}

export async function reveal(id, account) {
  const wallet = walletClient();
  await switchToMainnet();
  const hash = await wallet.writeContract({
    account,
    address: DECAY_ADDRESS,
    abi: ABI,
    functionName: "reveal",
    args: [BigInt(id)],
  });
  return hash;
}

export function watchReveals(onEvent) {
  return publicClient.watchContractEvent({
    address: DECAY_ADDRESS,
    abi: ABI,
    eventName: "Revealed",
    onLogs: (logs) => logs.forEach(l => onEvent({
      id: Number(l.args.id),
      viewer: l.args.viewer,
      viewCount: Number(l.args.viewCount),
      txHash: l.transactionHash,
    })),
  });
}

export function watchShattered(onEvent) {
  return publicClient.watchContractEvent({
    address: DECAY_ADDRESS,
    abi: ABI,
    eventName: "Shattered",
    onLogs: (logs) => logs.forEach(l => onEvent({
      id: Number(l.args.id),
      viewCount: Number(l.args.viewCount),
      finalSvg: l.args.finalSvg,
      txHash: l.transactionHash,
    })),
  });
}

export function shortAddr(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

export { decodeEventLog, formatEther };
