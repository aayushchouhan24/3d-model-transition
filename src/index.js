import './styles.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader'
import gsap from 'gsap'
import { Power4 } from 'gsap/all'

const sizes = {
  width: window.innerWidth,
  height: window.innerHeight,
}

let isAnimating = false, count = 0

const mouse = new THREE.Vector2()

const scene = new THREE.Scene()

const clock = new THREE.Clock()

const camera = new THREE.PerspectiveCamera(39.6, sizes.width / sizes.height, 0.01, 1000)
camera.position.set(0.315391, 1.7303, 5.05241)
scene.add(camera)

const ambientLight = new THREE.AmbientLight(0x404040)
scene.add(ambientLight)

const loader = new GLTFLoader()
const draco = new DRACOLoader()
draco.setDecoderConfig({ type: 'js' })
draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/')
loader.setDRACOLoader(draco)

const urls = ['/html.glb', '/java.glb', '/python.glb'], colors0 = ["#86573c", "#474981", "#725187"]
let groupPose = true, models = [], mixer = []

const Group = new THREE.Group()
const mat0 = new THREE.MeshStandardMaterial({ color: colors0[0] })
const mat1 = new THREE.MeshStandardMaterial({ color: colors0[1] })
mat0.dithering = true
mat1.dithering = true


const dirLight = new THREE.DirectionalLight(0xffffff, 1.0)
scene.add(dirLight, new THREE.DirectionalLightHelper(dirLight, .5))

loader.load('Backdrop.glb', (glb) => {
  console.log(glb.scene.children[0])
  glb.scene.children[0].material = mat0
  glb.scene.children[1].material = mat1
  Group.add(glb.scene)
})


urls.map((element, i) => loadMod(i, element))

document.querySelector('.go').addEventListener('click', () => animate(false))
document.querySelector('.back').addEventListener('click', () => count > 0 && animate(true))

function animate(back = false) {
  if (!isAnimating) {
    const model = getModel(count)
    const model2 = getModel(count + 1)
    const model3 = getModel(count - 1)

    setColor(count, back)

    gsap.to(model.rotation, {
      y: Math.PI * 2,
      ease: Power4.easeInOut,
      duration: 4,
      onComplete: () => {
        model.rotation.y = 0
      },
    })

    if (back && count > 0) {
      gsap.to(Group.rotation, {
        z: Group.rotation.z - Math.PI,
        ease: Power4.easeInOut,
        duration: 4,
        onStart: () => {
          isAnimating = true
          model3.visible = true
          groupPose ? flipModel(model3) : flipModel(model3, true)
        },
        onComplete: () => {
          isAnimating = false
          model.visible = false
          groupPose = !groupPose
          count--
        },
      })

    } else {

      gsap.to(Group.rotation, {
        z: Group.rotation.z + Math.PI,
        ease: Power4.easeInOut,
        duration: 4,
        onStart: () => {
          isAnimating = true
          model2.visible = true
          groupPose ? flipModel(model2) : flipModel(model2, true)
        },
        onComplete: () => {
          isAnimating = false
          model.visible = false
          groupPose = !groupPose
          count++
        },
      })
    }

  }

}

scene.add(Group)


addEventListener('mousemove', (e) => {
  mouse.set(e.clientX / innerWidth, e.clientY / innerHeight)
})

const renderer = new THREE.WebGLRenderer({ precision: "highp", antialias: true })
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ReinhardToneMapping
renderer.toneMappingExposure = 2.3
renderer.physicallyCorrectLights = true
renderer.dithering = true
renderer.gammaOutput = true
renderer.gammaFactor = 1.2
document.body.append(renderer.domElement)
renderer.setSize(sizes.width, sizes.height)
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

window.addEventListener('resize', fit)


function fit() {
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight
  camera.aspect = sizes.width / sizes.height

  camera.updateProjectionMatrix()
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
}

fit()

function getModel(i) {
  if (models.length === 0) return undefined
  return models[Math.floor(i) % models.length]
}

function setColor(i, back) {
  const color0 = back ? colors0[Math.floor(i - 1) % models.length] : colors0[Math.floor(i + 1) % models.length]
  groupPose ? mat1.color.set(color0) : mat0.color.set(color0)
}

function flipModel(model, unflip = false) {
  model.rotation.z = unflip ? 0 : Math.PI
  model.position.y = unflip ? 0.01 : -0.01
}

async function loadMod(i, url) {
  loader.load(url, (obj) => {
    models[i] = obj.scene
    mixer[i] = new THREE.AnimationMixer(obj.scene)
    obj.animations.forEach(animation => {
      const action = mixer[i].clipAction(animation)
      action.play()
    })
    Group.add(obj.scene)
    obj.scene.visible = i === 0
  })
}

const loop = () => {
  Group.rotation.x = THREE.MathUtils.lerp(Group.rotation.x, mouse.y / 20, .02)
  Group.rotation.y = THREE.MathUtils.lerp(Group.rotation.y, mouse.x / 20, .02)
  Group.position.z = THREE.MathUtils.lerp(Group.rotation.x, (mouse.x - .5) * 10, .02)



  if (mixer[0]) {
    mixer[0].update(0.01) // Update the animation
  }

  renderer.render(scene, camera)
  window.requestAnimationFrame(loop)
}

loop()
