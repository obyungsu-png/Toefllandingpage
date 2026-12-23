
  import { createRoot } from "react-dom/client";
  import App from "./App";
  import "./index.css";
  import { startTpoPrefetch } from "./utils/listCache";
  import { reloadOnce } from "./utils/loadChunk";

  // TPO 목록(가장 무거운 요청)을 React 마운트 전에 미리 시작
  startTpoPrefetch();

  // 화면 파일을 못 받으면 lazy(utils/loadChunk)가 스스로 다시 시도한다.
  // 여기서는 그 밖의 곳에서 부른 파일이 새 배포로 사라졌을 때만 페이지를 한 번 새로 연다.
  const isStaleChunkError = (message: string) =>
    /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i.test(message);

  window.addEventListener('unhandledrejection', (event) => {
    if (navigator.onLine && isStaleChunkError(String(event.reason?.message || event.reason || ''))) reloadOnce();
  });

  createRoot(document.getElementById("root")!).render(<App />);
  