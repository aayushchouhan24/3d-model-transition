import './styles.css'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader'
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js"
import { FontLoader } from 'three/examples/jsm/loaders/FontLoader'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'

import TouchTexture from './TouchTexture.js'
import gsap from 'gsap'
import { Expo, Power4, EasePack, ExpoScaleEase } from 'gsap/all'
import GUI from 'lil-gui'


const isAndroid = /Mobi|Android/i.test(navigator.userAgent) && !window.MSStream
const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent) && !window.MSStream
const isMobileDevice = isAndroid || isIOS

const sizes = { width: window.innerWidth, height: window.innerHeight }

const urls = ['html', 'java', 'python', 'react']

const texts = ['DEVE\nLP\nMENT', 'CRE\nJAV\nDV', 'PR\nGM\nMING', 'RO\n\nT']

const colors = ["#433126", "#212121", "#281B34", "#212121"]

let isAnimating = true, count = 0, groupPose = true, models = [], mixer = [], speed = 2, delta = 0


const mouse = new THREE.Vector2(), mouseR = new THREE.Vector2(), gyro = new THREE.Vector3(), clock = new THREE.Clock()

var scene, camera, renderer, loader, composer, fontLoader, mat0, mat1, group, manager, raycaster, matLite, textMesh, objs = {}, random = Array.from({ length: 100 }, () => Math.random() * 2 - 1)

const touchTexture = new TouchTexture()

touchTexture.initTexture()

function init() {
  scene = new THREE.Scene()
  raycaster = new THREE.Raycaster()

  camera = new THREE.PerspectiveCamera(39.6, sizes.width / sizes.height, 0.01, 1000)
  camera.position.set(0.315391, 1.7303, 6.05241)
  scene.add(camera)

  new RGBELoader().load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/blocky_photo_studio_1k.hdr', (texture) => {
    texture.mapping = THREE.EquirectangularReflectionMapping
    scene.environment = texture
  })

  manager = new THREE.LoadingManager()

  fontLoader = new FontLoader()

  loader = new GLTFLoader(manager)
  const draco = new DRACOLoader(manager)
  draco.setDecoderConfig({ type: 'js' })
  draco.setDecoderPath('https://www.gstatic.com/draco/v1/decoders/')
  loader.setDRACOLoader(draco)


  mat0 = new THREE.MeshBasicMaterial({ color: colors[0] })
  mat1 = new THREE.MeshBasicMaterial({ color: colors[1] })

  matLite = generateWater()

  sceneLoader()

  group = new THREE.Group()
  scene.add(group)

  renderer = new THREE.WebGLRenderer({ precision: "highp", antialias: true, dithering: true })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ReinhardToneMapping
  renderer.toneMappingExposure = .65
  renderer.physicallyCorrectLights = true
  document.body.append(renderer.domElement)
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  postprocessing()

  fit()

  loadBackdrop()
  loadModels()

  isMobileDevice && requestGyro()

  eventListeners()
  renderLoop()
}

function eventListeners() {
  document.querySelector('.go').addEventListener('click', () => animate(false))

  window.addEventListener('resize', fit)

  addEventListener('mousemove', setMouse)

  window.DeviceMotionEvent && window.addEventListener('devicemotion', setGyro)

}

function postprocessing() {

  const renderTarget = new THREE.WebGLRenderTarget(sizes.width, sizes.height, {
    samples: 8,
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat
  })

  const renderScene = new RenderPass(scene, camera)
  composer = new EffectComposer(renderer, renderTarget)


  const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85)
  bloomPass.threshold = 1
  bloomPass.strength = .2
  bloomPass.radius = -.4

  const outputPass = new OutputPass()

  if (renderer.getPixelRatio() === 1 && !renderer.capabilities.isWebGL2) {
    const smaaPass = new SMAAPass()
    composer.addPass(smaaPass)
  }

  composer.addPass(renderScene)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)


}

function animate(back = false, auto = false, duration = 4) {
  if (auto) setTimeout(() => animate(true, false, 0.2), duration * 1001)
  const ease = Power4.easeInOut
  if (duration < 1) isAnimating = false
  if (!isAnimating) {
    const model = getModel(count)
    const model2 = getModel(count + 1)
    const model3 = getModel(count - 1)

    setColor(count, back)
    if (duration < 1) isAnimating = true
    else if (!isMobileDevice) animateText(count)

    gsap.to(model.rotation, {
      y: (groupPose ? Math.PI : - Math.PI) * 2,
      ease, duration, onComplete: () => model.rotation.y = 0,
    })

    if (back && count > 0) {
      gsap.to(group.rotation, {
        z: group.rotation.z - Math.PI,
        ease, duration,
        onStart: () => {
          isAnimating = true
          model3.visible = true
          groupPose ? flipModel(model3) : flipModel(model3, true)
        },
        onComplete: () => {
          model.visible = false
          groupPose = !groupPose
          count--
          if (isMobileDevice) isAnimating = false
        },
      })

    } else {

      gsap.to(group.rotation, {
        z: group.rotation.z + Math.PI,
        ease, duration,
        onStart: () => {
          isAnimating = true
          model2.visible = true
          groupPose ? flipModel(model2) : flipModel(model2, true)
        },
        onComplete: () => {
          model.visible = false
          groupPose = !groupPose
          count++
          if (isMobileDevice) isAnimating = false
        },
      })
    }

  }

}

function fit() {
  sizes.width = window.innerWidth
  sizes.height = window.innerHeight
  camera.aspect = sizes.width / sizes.height

  camera.updateProjectionMatrix()
  renderer.setSize(sizes.width, sizes.height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  composer.setSize(sizes.width, sizes.height)
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2))


}

function getModel(i) {
  if (models.length === 0) return undefined
  return models[Math.floor(i) % models.length]
}

function setColor(i, back) {
  const color = back ? colors[Math.floor(i - 1) % models.length] : colors[Math.floor(i + 1) % models.length]
  groupPose ? mat1.color.set(color) : mat0.color.set(color)
}

function flipModel(model, unflip = false) {
  model.rotation.z = unflip ? 0 : Math.PI
  model.position.y = unflip ? 0.01 : -0.01
}

async function loadMod(i, url) {
  loader.load(url, (obj) => {
    models[i] = obj.scene
    mixer[i] = new THREE.AnimationMixer(obj.scene)

    applyMaterial(obj.scene, i)
    obj.animations.forEach(animation => {
      const action = mixer[i].clipAction(animation)
      action.play()
    })

    group.add(obj.scene)
    obj.scene.visible = i === 0
  })
}

function applyMaterial(object, i) {

  const loader = new THREE.TextureLoader()
  const texture = loader.load(urls[i] + '/texture.jpg')
  texture.flipY = false
  texture.colorSpace = THREE.SRGBColorSpace

  var material

  // if ((urls[i] == 'html')) {

  //   const map = loader.load(urls[i] + '/map.png')
  //   map.flipY = false
  //   map.colorSpace = THREE.SRGBColorSpace
  //   map.generateMipmaps = false
  //   map.minFilter = THREE.NearestFilter
  //   map.magFilter = THREE.NearestFilter

  //   const roughnessMap = loader.load(urls[i] + '/roughness.png')
  //   roughnessMap.flipY = false
  //   roughnessMap.generateMipmaps = false
  //   roughnessMap.minFilter = THREE.NearestFilter
  //   roughnessMap.magFilter = THREE.NearestFilter
  //   roughnessMap.colorSpace = THREE.SRGBColorSpace

  //   const metalnessMap = loader.load(urls[i] + '/metalness.png')
  //   metalnessMap.flipY = false
  //   metalnessMap.colorSpace = THREE.SRGBColorSpace
  //   metalnessMap.generateMipmaps = false
  //   metalnessMap.minFilter = THREE.NearestFilter
  //   metalnessMap.magFilter = THREE.NearestFilter

  //   const normalMap = loader.load(urls[i] + '/normal.png')
  //   normalMap.flipY = false
  //   normalMap.generateMipmaps = false
  //   normalMap.minFilter = THREE.NearestFilter
  //   normalMap.magFilter = THREE.NearestFilter
  //   normalMap.colorSpace = THREE.SRGBColorSpace

  //   const displacementMap = loader.load(urls[i] + '/displacement.png')
  //   displacementMap.flipY = false
  //   displacementMap.colorSpace = THREE.SRGBColorSpace
  //   displacementMap.generateMipmaps = false
  //   displacementMap.minFilter = THREE.NearestFilter
  //   displacementMap.magFilter = THREE.NearestFilter

  //   material = new THREE.MeshPhysicalMaterial({
  //     map,
  //     roughnessMap,
  //     metalnessMap,
  //     displacementMap,
  //     displacementScale: -0.005,
  //     normalMap,
  //     normalScale: new THREE.Vector2(1.07, 1.07),
  //     metalness: 1,
  //   })
  //   dat.add(material, 'displacementScale').min(-.05).max(.05).step(0.00001)
  // } else material = new THREE.MeshBasicMaterial({ map: texture })

  material = new THREE.MeshBasicMaterial({ map: texture })

  object.traverse((child) => {
    objs[child.name] = child

    if (child.name.includes('gola')) {
      gsap.to(child.position, {
        y: Math.random() * 2 - 1,
        z: Math.random() * 2 - 1,
        duration: (Math.random() * 5) + 3,
        modifiers: {
          y: (y) => y * mouse.x / 3
        },
        ease: ExpoScaleEase,
        repeat: -1,
        yoyo: true
      })
    }


    if (child.isMesh && (!child.name.includes('react2') && !child.name.includes('logoR'))) child.material = material

    if (child.isMesh && child.name.includes('react2')) {
      if (!child.name.includes('react223')) {
        child.material.emissiveIntensity = -.8
        child.material.color = child.material.emissive
      }
    }

    if (child.name == 'glasscube') {
      const material = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        transmission: 1,
        roughness: 0.1,
        ior: 1.1,
        thickness: 0.7,
      })
      child.material = material
    }

  })
}

function generateWater() {
  return new THREE.ShaderMaterial({
    transparent: true,
    opacity: .1,
    uniforms: {
      uTexture: { value: touchTexture.texture },
    },
    vertexShader: `
    uniform sampler2D uTexture;
    varying vec2 vUv;
    void main() {
      vUv.x = uv.x*.40;
      vUv.y = uv.y*.95;
      vec4 tex = texture2D(uTexture, vUv);
      vec4 modelPosition = modelMatrix * vec4(position, 1.0);
      modelPosition.x += tex.r/10.0;
      modelPosition.y += tex.g;
      modelPosition.z += tex.b/5.0;
      gl_Position = projectionMatrix * viewMatrix * modelPosition;
    }
  `,
    fragmentShader: ` 
    uniform sampler2D uTexture;
    varying vec2 vUv;

    void main() {
      gl_FragColor =vec4(0.0, 0.0, 0.0, .2);
    }
  `,
  })
}

function sceneLoader() {
  const loading = new THREE.Mesh(new THREE.PlaneGeometry(10, 10, 10), mat0)
  loading.position.z = 3.8
  loading.rotateX(Math.PI / 4)
  scene.add(loading)
  manager.onLoad = async function () {
    // animate(false, true, .2)
    gsap.to(loading.position, {
      z: -6,
      duration: 2,
      ease: Expo.easeInOut,
      onStart: () => {
        loading.position.z = 0.5
        setTimeout(() => loadFont(texts[0]), 1800)
      },
      onComplete: () => {
        scene.remove(loading)
        if (isMobileDevice) isAnimating = false
      }
    })
  }
}

function animateText(i) {
  isAnimating = true

  const plane = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), groupPose ? mat0 : mat1)
  plane.position.set(3, 5.5, -4.9)
  scene.add(plane)

  if (!(texts.length === 0) && textMesh) {
    gsap.to(textMesh.position, {
      y: 6,
      duration: 1.7,
      ease: Power4.easeInOut,
      onComplete: () => {
        plane.remove(textMesh, plane)
        scene.remove(textMesh, plane)
        textMesh.geometry.dispose()
        setTimeout(() => loadFont(texts[Math.floor(i + 1) % texts.length]), 1000)
      }
    })
  }
}

function createText(text, size, font, mat, position, rotation) {
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(font.generateShapes(text, size)), mat)
  mesh.position.set(position[0], position[1], position[2])
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2])
  return mesh
}

function loadFont(txt) {
  if (!isMobileDevice)
    fontLoader.load('stretch.json', function (font) {
      let i = { v: 0 }
      const geometry = new THREE.ShapeGeometry(font.generateShapes('', .75))
      textMesh = new THREE.Mesh(geometry, matLite)
      textMesh.scale.y = 1
      textMesh.position.set(1.8, 2.5, -5)

      scene.add(textMesh)

      let blink = true

      const intervalId = setInterval(() => (blink = !blink), 700)

      gsap.to(i, {
        v: txt.length,
        ease: EasePack.RoughEase,
        duration: 1,
        onUpdate: () => {
          isAnimating = true
          textMesh.geometry.dispose()
          textMesh.geometry = new THREE.ShapeGeometry(font.generateShapes(txt.substring(0, Math.floor(i.v)) + (blink && i.v != txt.length ? '|' : ''), .75))
        },
        onComplete: () => {
          setTimeout(() => isAnimating = false, 1000)
          clearInterval(intervalId)
        }
      })
    })
}

function loadModels() {
  if (!isMobileDevice) urls.map((element, i) => loadMod(i, element + '/model.glb'))
  else urls.map((element, i) => loadMod(i, element + '/mobile/model.glb'))

}

function loadBackdrop() {
  loader.load('backdrop/backdrop.gltf', (glb) => {
    glb.scene.children[0].material = mat0
    glb.scene.children[1].material = mat1
    group.add(glb.scene)
  })
  loader.load('backdrop/lights.glb', (glb) => {
    glb.scene.traverse((child) => {
      if (child.isMesh) {
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1)
        directionalLight.position.copy(child.position)
        directionalLight.rotation.copy(child.rotation)
        directionalLight.scale.copy(child.scale)
        directionalLight.intensity = child.material.emissiveIntensity
        scene.add(directionalLight)
      }

    })
  })
}

function requestGyro() {
  if (DeviceMotionEvent && typeof DeviceMotionEvent.requestPermission === "function")
    DeviceMotionEvent.requestPermission()
}

function setGyro(event) {
  gyro.x = Math.min(Math.max(event.accelerationIncludingGravity.x, -.3), .3)
  gyro.y = Math.min(Math.max(event.accelerationIncludingGravity.x, -5), 5) * (isIOS ? -1 : 1)
  gyro.z = Math.min(Math.max(event.accelerationIncludingGravity.y, 0), 5)
}

function setMouse(e) {
  mouse.set(e.clientX / innerWidth, e.clientY / innerHeight)
  onMouseMove(e)
}

function convertRange(value, oldMin, oldMax, newMin, newMax) {
  var normalizedValue = (value - oldMin) / (oldMax - oldMin)
  var newValue = (normalizedValue * (newMax - newMin)) + newMin
  return newValue
}

function interactiveMovements() {
  if (!isMobileDevice) {
    //Rotating Scene on x mouse Movement at y axis
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, mouse.x / 4, .019)

    //Moving Scene on x mouse Movement at z axis
    group.position.z = THREE.MathUtils.lerp(group.position.z, 1 - Math.abs((mouse.x * 2) - 1), .02)

    //Rotating Scene on y mouse Movement at x axis
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, ((mouse.y * 2) - 1) / 20, .02)

    //Moving Scene on y mouse Movement at y axis
    group.position.y = THREE.MathUtils.lerp(group.position.y, ((mouse.y * 2) - 1) / 10, .02)

    //Rotating Camera on y mouse Movement at x axis
    camera.rotation.x = THREE.MathUtils.lerp(camera.rotation.x, mouse.y / 50, .02)

  } else {
    //Rotating Scene on x gyro Movement at y axis
    group.rotation.y = THREE.MathUtils.lerp(group.rotation.y, -gyro.x / 4, .02)

    //Moving Scene on x gyro Movement at z axis 
    group.position.z = THREE.MathUtils.lerp(group.position.z, Math.abs(gyro.y) / 6, .03)

    //Rotating Scene on y gyro Movement at x axis
    group.rotation.x = THREE.MathUtils.lerp(group.rotation.x, convertRange(gyro.z, 0, 10, -1, 1) / 10, .05)

    //Moving Scene on y gyro Movement at y axis
    group.position.y = THREE.MathUtils.lerp(group.position.y, convertRange(gyro.z, 0, 10, -1, 1) / 6, .05)

  }

  if (objs) {
    if (objs.reactlogo)
      objs.reactlogo.rotation.y -= delta
    if (objs.react2)
      objs.react2.rotation.y -= delta
    
    Object.keys(objs).forEach((key, i) => {
      if (key.includes('itemsR')) {
        const val = Math.floor(Math.abs(random[i]) * 2) + 1
        switch (val) {
          case 1:
            objs[key].rotation.x = THREE.MathUtils.lerp(objs[key].rotation.x, mouse.x * random[i] * 1.2, .04)
            break

          case 2:
            objs[key].rotation.y = THREE.MathUtils.lerp(objs[key].rotation.y, mouse.x * random[i] * 1.2, .04)
            break
        }
      }

      if (key == 'gun' && !isMobileDevice) {
        objs[key].rotation.z = THREE.MathUtils.lerp(objs[key].rotation.z, convertRange(mouse.x, 0, 1, -Math.PI / 22, Math.PI / 22), .04)
      }
      if (key == 'cards' && !isMobileDevice) {
        objs[key].rotation.x = THREE.MathUtils.lerp(objs[key].rotation.x, convertRange(mouse.x, 0, 1, -.5, -.4), .04)
      }

    })
  }
}

function onMouseMove(e) {
  mouseR.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1)
  raycaster.setFromCamera(mouseR, camera)
  if (textMesh) {
    const intersects = raycaster.intersectObject(textMesh)
    if (intersects.length > 0) {
      const intersectionPoint = intersects[0].point
      intersectionPoint.x = convertRange(intersectionPoint.x, 1.2, 5.0, 0, 1)
      intersectionPoint.y = convertRange(intersectionPoint.y, 2, .1, 1, 0) - 1
      touchTexture.addTouch(intersectionPoint)
    }

  }
}

function playAnimations() {
  mixer.forEach(mixer => mixer.update(0.01))
}

const renderLoop = () => {
  touchTexture.update()

  window.requestAnimationFrame(renderLoop)
  delta = clock.getDelta()


  interactiveMovements()
  playAnimations()

  // renderer.render(scene, camera)
  composer.render()

}

init()