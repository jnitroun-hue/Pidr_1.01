import {writeFile} from 'node:fs/promises';

// Optional silent recording of the local demo. Keep capture code outside the game bundle.
export async function recordDemo(page) {
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', ({sessionId,data,metadata}) => {
    frames.push({data, time:metadata.timestamp});
    void cdp.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
  });
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:94});
  await page.waitForTimeout(500);
  return async () => {
    await cdp.send('Page.stopScreencast');
    await cdp.detach();
    const encoder = await page.context().browser().newPage();
    try {
      // Replay at the captured timestamps, including pauses between compositor frames.
      const bytes = await encoder.evaluate(async frames=>{
        const first = frames[0].time;
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const decode = async frame=>{
          const img = new Image();
          img.src = 'data:image/jpeg;base64,'+frame.data;
          await img.decode();
          return img;
        };
        const initial = await decode(frames[0]);
        canvas.width = initial.width;
        canvas.height = initial.height;
        const recorder = new MediaRecorder(canvas.captureStream(40),{
          mimeType:'video/webm;codecs=vp8', videoBitsPerSecond:3500000,
        });
        const chunks=[];
        recorder.ondataavailable=e=>chunks.push(e.data);
        const done = new Promise(resolve=>{recorder.onstop=resolve;});
        const wait = ms=>new Promise(resolve=>setTimeout(resolve,ms));
        recorder.start();
        context.drawImage(initial,0,0);
        const start=performance.now();
        for(const frame of frames.slice(1)){
          const due=start+1000*(frame.time-first);
          if(performance.now()-due>48) continue;
          const img=await decode(frame);
          if(due>performance.now()) await wait(due-performance.now());
          context.drawImage(img,0,0);
        }
        await wait(300);
        recorder.stop();
        await done;
        const blob = new Blob(chunks,{type:'video/webm'});
        const video = document.createElement('video');
        video.muted=true;
        video.src=URL.createObjectURL(blob);
        await video.play();
        if(video.videoWidth !== canvas.width || video.videoHeight !== canvas.height) throw Error('Recording dimensions changed');
        const reader=new FileReader();
        const result = new Promise(resolve=>{reader.onload=()=>resolve(reader.result.split(',')[1]);});
        reader.readAsDataURL(blob);
        return result;
      },frames);
      await writeFile(new URL('./for-review/royale-demo.webm',import.meta.url),Buffer.from(bytes,'base64'));
      console.log(frames.length,'compositor frames captured');
    } finally { await encoder.close(); }
  };
}
