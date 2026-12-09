const coreUrl = "https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js";
const targetBytes = 8 * 1024 * 1024;

self.onmessage = async ({ data: file }) => {
  try {
    importScripts(coreUrl);
    const wasmURL = coreUrl.replace(/\.js$/, ".wasm");
    const ffmpeg = await self.createFFmpegCore({
      mainScriptUrlOrBlob: coreUrl + "#" + btoa(JSON.stringify({ wasmURL })),
    });
    const probeOutput = [];
    ffmpeg.setLogger(({ type, message }) => {
      if (type === "stdout") probeOutput.push(message);
    });
    ffmpeg.setProgress(({ progress }) => {
      if (Number.isFinite(progress)) self.postMessage({ progress: Math.min(99, Math.max(0, Math.floor(progress * 100))) });
    });
    ffmpeg.FS.writeFile("source", new Uint8Array(await file.arrayBuffer()));
    ffmpeg.ffprobe("-v", "error", "-select_streams", "v:0", "-show_entries", "stream=index:format=duration", "-of", "json", "source");
    ffmpeg.reset();
    ffmpeg.setLogger(() => {});
    let info;
    try {
      info = JSON.parse(probeOutput.join("\n"));
    } catch {
      throw new Error("تعذّرت قراءة الفيديو. اختاري ملف فيديو صالحًا.");
    }
    const duration = Number(info.format?.duration);
    if (!info.streams?.length || !Number.isFinite(duration) || duration <= 0) {
      throw new Error("تعذّرت قراءة مدة الفيديو أو محتواه.");
    }
    const audioRate = duration > 120 ? 48 : 64;
    const bitrate = Math.min(1600, Math.floor(targetBytes * 8 / duration / 1000) - audioRate);
    if (bitrate < 100) throw new Error("مدة الفيديو طويلة جدًا للحجم المناسب للمتجر. اختاري مقطعًا أقصر.");
    let video;
    for (const rate of [bitrate, Math.floor(bitrate * 0.7)]) {
      const dimension = rate < 400 ? 720 : 1280;
      ffmpeg.exec("-y", "-i", "source", "-map", "0:v:0", "-map", "0:a:0?", "-sn", "-dn",
        "-vf", "scale=w='min(iw," + dimension + ")':h='min(ih," + dimension + ")':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=bicubic",
        "-fpsmax", "30", "-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p",
        "-b:v", rate + "k", "-maxrate", rate + "k", "-bufsize", (rate * 2) + "k",
        "-c:a", "aac", "-b:a", audioRate + "k", "-ac", "2", "-movflags", "+faststart",
        "-map_metadata", "-1", "compressed.mp4");
      if (ffmpeg.ret !== 0) throw new Error("تعذّر تحويل الفيديو. جرّبي ملف MP4 أو MOV أو WebM آخر.");
      ffmpeg.reset();
      video = ffmpeg.FS.readFile("compressed.mp4");
      if (video.byteLength > 0 && video.byteLength <= targetBytes + 1024 * 1024) break;
    }
    if (!video?.byteLength || video.byteLength > targetBytes + 1024 * 1024) {
      throw new Error("تعذّر ضغط الفيديو للحجم المطلوب. اختاري مقطعًا أقصر.");
    }
    ffmpeg.exec("-y", "-i", "compressed.mp4", "-frames:v", "1",
      "-vf", "scale=480:480:force_original_aspect_ratio=decrease:force_divisible_by=2", "-q:v", "4", "poster.jpg");
    const poster = ffmpeg.ret === 0 ? ffmpeg.FS.readFile("poster.jpg") : null;
    self.postMessage({ video, poster }, poster ? [video.buffer, poster.buffer] : [video.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || "تعذّرت معالجة الفيديو." });
  }
};
