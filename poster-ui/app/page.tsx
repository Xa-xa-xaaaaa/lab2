"use client";
import { useState, useEffect } from "react";
import Web3 from "web3";

declare global {
  interface Window {
    ethereum?: any;
  }
}

const CONTRACT_ADDRESS = "0x5804bA4797dCE792Da0baEc267c642DA7493eBfA";

const CONTRACT_ABI = [
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" },
      { "indexed": false, "internalType": "string", "name": "content", "type": "string" },
      { "indexed": true, "internalType": "string", "name": "tag", "type": "string" }
    ],
    "name": "NewPost",
    "type": "event"
  },
  {
    "inputs": [
      { "internalType": "string", "name": "content", "type": "string" },
      { "internalType": "string", "name": "tag", "type": "string" }
    ],
    "name": "post",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
];

export default function Home() {
  const [web3, setWeb3] = useState<Web3 | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [contract, setContract] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  
  const [content, setContent] = useState("");
  const [tag, setTag] = useState("");
  const [filterTag, setFilterTag] = useState("");

    const connectWallet = async () => {
    if (window.ethereum) {
      try {
        const web3Instance = new Web3(window.ethereum);
        await window.ethereum.request({ method: "eth_requestAccounts" });
        
        const chainId = await window.ethereum.request({ method: "eth_chainId" });
        if (chainId !== "0xaa36a7") {
          try {
            await window.ethereum.request({
              method: "wallet_switchEthereumChain",
              params: [{ chainId: "0xaa36a7" }],
            });
          } catch (switchError: any) {
            if (switchError.code === 4902) {
              await window.ethereum.request({
                method: "wallet_addEthereumChain",
                params: [
                  {
                    chainId: "0xaa36a7",
                    chainName: "Sepolia",
                    rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
                    blockExplorerUrls: ["https://sepolia.etherscan.io"],
                    nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
                  },
                ],
              });
            }
          }
        }

        const accounts = await web3Instance.eth.getAccounts();
        setWeb3(web3Instance);
        setAccount(accounts[0]);
        const contractInstance = new web3Instance.eth.Contract(CONTRACT_ABI, CONTRACT_ADDRESS);
        setContract(contractInstance);
      } catch (error) {
        console.error("Ошибка подключения:", error);
      }
    } else {
      alert("Пожалуйста, установите MetaMask");
    }
  };

   const loadPosts = async () => {
    if (!contract || !web3) return;
    try {
      const latestBlock = await web3.eth.getBlockNumber();
      
      const latestBlockNumber = Number(latestBlock);
      
      const fromBlock = latestBlockNumber > 10000 ? latestBlockNumber - 10000 : 0;

      const events = await contract.getPastEvents("NewPost", {
        fromBlock: fromBlock,
        toBlock: "latest",
      });
      
      const formattedPosts = events.map((event: any) => ({
        user: event.returnValues.user,
        content: event.returnValues.content,
        tagHash: event.returnValues.tag,
      }));
      setPosts(formattedPosts.reverse());
    } catch (error) {
      console.error("Ошибка загрузки постов:", error);
    }
  };

  const createPost = async () => {
    if (!contract || !account || !content || !tag) return;
    try {
      await contract.methods.post(content, tag).send({ from: account });
      setContent("");
      setTag("");
      loadPosts();
    } catch (error) {
      console.error("Ошибка отправки:", error);
    }
  };

  useEffect(() => {
    if (contract) {
      loadPosts();
    }
  }, [contract]);

  const filteredPosts = filterTag && web3
    ? posts.filter((post) => post.tagHash === web3.utils.keccak256(filterTag))
    : posts;

  return (
    <main className="p-8 max-w-3xl mx-auto font-sans">
      <h1 className="text-3xl font-bold mb-6 text-center">Poster dApp</h1>
      
      <div className="mb-8 text-center">
        {!account ? (
          <button onClick={connectWallet} className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700">
            Подключить кошелек
          </button>
        ) : (
          <p className="text-green-600 font-semibold break-all">Кошелек подключен: {account}</p>
        )}
      </div>

      {account && (
        <div className="mb-8 p-4 border rounded shadow-sm bg-gray-100 text-black">
          <h2 className="text-xl font-semibold mb-4 text-black">Создать пост</h2>
          <input
            type="text"
            placeholder="Введите текст сообщения..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full p-2 border rounded mb-2"
          />
          <input
            type="text"
            placeholder="Введите тег (например: test)"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            className="w-full p-2 border rounded mb-4"
          />
          <button onClick={createPost} className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 w-full font-bold">
            Отправить в блокчейн
          </button>
        </div>
      )}

      <div className="text-black">
        <h2 className="text-xl font-semibold mb-2">Лента постов</h2>
        
        <div className="mb-4 bg-yellow-50 p-3 rounded border border-yellow-200">
          <label className="block text-sm font-medium text-yellow-800 mb-1">Фильтр по тегу</label>
          <input
            type="text"
            placeholder="Введите точный тег..."
            value={filterTag}
            onChange={(e) => setFilterTag(e.target.value)}
            className="w-full p-2 border rounded text-black"
          />
        </div>

        <ul className="space-y-4">
          {filteredPosts.length === 0 ? (
            <p className="text-gray-500">Постов пока нет.</p>
          ) : (
            filteredPosts.map((post, index) => (
              <li key={index} className="p-4 border rounded shadow-sm bg-white">
                <p className="font-bold text-lg text-black mb-2">Текст: {post.content}</p>
                <div className="text-sm text-gray-700">
                  <p><strong>Адрес автора:</strong> <span className="break-all text-blue-600">{post.user}</span></p>
                  <p className="mt-1">
                    <strong>Тег (хеш):</strong> <span className="break-all font-mono text-xs text-gray-500">{post.tagHash}</span>
                  </p>
                </div>
              </li>
            ))
          )}
        </ul>
      </div>
    </main>
  );
}