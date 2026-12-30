// One frame at a time. Only landmarks and a small person matte leave this worker.
let detector
let masking=true,slow=0
async function init(){
  const {FilesetResolver,PoseLandmarker}=await import('./vision_bundle.mjs')
  const files=await FilesetResolver.forVisionTasks('/pose')
  const create=()=>PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'/pose/lite.task',delegate:'CPU'},
    runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:masking,
    minPoseDetectionConfidence:.48,minPosePresenceConfidence:.5,minTrackingConfidence:.5
  })
  try{detector=await create()}catch{masking=false;detector=await create()}
  postMessage({ready:true})
}
function downsample(mask){
  const src=mask.getAsFloat32Array()
  const width=Math.round(104*mask.width/Math.max(mask.width,mask.height))
  const height=Math.round(104*mask.height/Math.max(mask.width,mask.height))
  const bytes=new Uint8ClampedArray(width*height*4)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const row=Math.floor((y+.5)*mask.height/height)
    const col=Math.floor((x+.5)*mask.width/width)
    bytes[(y*width+x)*4+3]=(src[row*mask.width+col]-.1)*450
  }
  return {width,height,bytes}
}
onmessage=async({data})=>{
  try{
    const start=performance.now()
    let result
    detector.detectForVideo(data.frame,data.time,r=>{
      const points=r.landmarks[0]?.slice(0,25).map(({x,y,z,visibility})=>({x,y,z,visibility}))||[]
      let matte=null
      if(masking&&points.length&&r.segmentationMasks?.[0]){
        try{matte=downsample(r.segmentationMasks[0])}catch{slow=5}
      }
      result={points,matte}
    })
    const cost=performance.now()-start
    slow=cost>110?slow+1:Math.max(0,slow-1)
    if(masking&&slow>=4){
      masking=false
      await detector.setOptions({outputSegmentationMasks:false})
    }
    postMessage({...result,cost},result.matte?[result.matte.bytes.buffer]:[])
  }catch{postMessage({failed:true})}
  finally{data.frame.close()}
}
init().catch(()=>postMessage({failed:true}))
