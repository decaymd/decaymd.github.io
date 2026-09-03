/* On-chain integration for decay.md — viem via ESM CDN, no build step. */

import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  defineChain,
  formatEther,
} from "https://esm.sh/viem@2.21.49";

export const DECAY_ADDRESS = "0xb8B9650CD83eF5cA7EC4cC9EED3F5feDB74b3Ee2";
export const RENDERER_ADDRESS = "0x8273D0A79266909aBC415a5E1f8C54a87f144925";
export const EXPLORER_URL = "https://robinhoodchain.blockscout.com";

export const CHAIN = defineChain({
  id: 4663,
  name: "Robinhood Chain",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://robinhood-rpc.publicnode.com"] },
  },
  blockExplorers: {
    default: { name: "Blockscout", url: EXPLORER_URL },
  },
});

export const ABI = [
  { type: "function", name: "MAX_SUPPLY", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "totalSupply", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "hasMinted", stateMutability: "view", inputs: [{ type: "address" }], outputs: [{ type: "bool" }] },
  { type: "function", name: "ownerOf", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "address" }] },
  { type: "function", name: "tokenURI", stateMutability: "view", inputs: [{ type: "uint256" }], outputs: [{ type: "string" }] },
  { type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ type: "uint256", name: "id" }], outputs: [] },
];

export const publicClient = createPublicClient({
  chain: CHAIN,
  transport: http(),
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

export async function switchToChain() {
  if (!window.ethereum) return;
  const hexId = "0x" + CHAIN.id.toString(16);
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: hexId }] });
  } catch (e) {
    if (e?.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [{
          chainId: hexId,
          chainName: CHAIN.name,
          nativeCurrency: CHAIN.nativeCurrency,
          rpcUrls: CHAIN.rpcUrls.default.http,
          blockExplorerUrls: [EXPLORER_URL],
        }],
      });
    }
  }
}

export async function read(fn, args = []) {
  return publicClient.readContract({ address: DECAY_ADDRESS, abi: ABI, functionName: fn, args });
}

export async function stats() {
  const [totalSupply, maxSupply] = await Promise.all([
    read("totalSupply"),
    read("MAX_SUPPLY"),
  ]);
  return {
    totalSupply: Number(totalSupply),
    maxSupply: Number(maxSupply),
  };
}

export async function mint(id, account) {
  const wallet = walletClient();
  await switchToChain();
  const hash = await wallet.writeContract({
    account,
    address: DECAY_ADDRESS,
    abi: ABI,
    functionName: "mint",
    args: [BigInt(id)],
  });
  return hash;
}

export function shortAddr(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

export { formatEther };
