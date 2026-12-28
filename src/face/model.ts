import * as api from '@vladmandic/face-api'

let loading: Promise<unknown> | undefined

export async function prepare() {
  const uri = new URL('face-1.7.15', document.baseURI).href
  loading ??= Promise.all([api.nets.tinyFaceDetector, api.nets.faceLandmark68TinyNet, api.nets.faceRecognitionNet]
    .map(net => net.isLoaded ? undefined : net.loadFromUri(uri)))
    .catch(error => { loading = undefined; throw error })
  await loading
}

const options = new api.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.35 })

export async function scan(frame: HTMLCanvasElement) {
  const faces = await api.detectAllFaces(frame, options)
  if (faces.length > 1) return 'multiple'
  const face = faces[0]
  if (!face || face.score < .65 || face.box.width < frame.width * .18) return 'missing'
  const [crop] = await api.extractFaces(frame, [face])
  if (!crop) return 'missing'
  const landmarks = await api.nets.faceLandmark68TinyNet.detectLandmarks(crop)
  if (Array.isArray(landmarks)) return 'missing'
  const [aligned] = await api.extractFaces(frame, [landmarks.align(face, { useDlibAlignment: true })])
  if (!aligned) return 'missing'
  return api.nets.faceRecognitionNet.computeFaceDescriptor(aligned) as Promise<Float32Array>
}
