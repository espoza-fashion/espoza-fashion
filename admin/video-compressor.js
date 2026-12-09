export function compressStoreVideo(file, onProgress) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./video-compressor-worker.js?v=1", import.meta.url));
    const finish = (callback, value) => {
      clearTimeout(timer);
      worker.terminate();
      callback(value);
    };
    const timer = setTimeout(() => finish(reject, new Error("استغرقت معالجة الفيديو وقتًا طويلاً. جرّبي مقطعًا أقصر.")), 10 * 60 * 1000);
    worker.onerror = () => finish(reject, new Error("تعذّر تشغيل معالج الفيديو. أعيدي المحاولة."));
    worker.onmessage = ({ data }) => {
      if (data.error) finish(reject, new Error(data.error));
      else if (data.video) finish(resolve, {
        video: new File([data.video], "video.mp4", { type: "video/mp4" }),
        poster: data.poster && new File([data.poster], "video-poster.jpg", { type: "image/jpeg" }),
      });
      else if (Number.isFinite(data.progress)) onProgress(data.progress);
    };
    worker.postMessage(file);
  });
}
