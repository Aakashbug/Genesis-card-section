import * as THREE from 'three'
import { useRef, useState, useEffect } from 'react'
import { Canvas, extend, useThree, useFrame } from '@react-three/fiber'
import { BallCollider, CuboidCollider, Physics, RigidBody, useRopeJoint, useSphericalJoint } from '@react-three/rapier'
import { MeshLineGeometry, MeshLineMaterial } from 'meshline'
import { Text } from '@react-three/drei'
import React from 'react'

extend({ MeshLineGeometry, MeshLineMaterial })
const ORIGINAL_CARD_LAYOUT = [[-3, 4.5, 0],[0, 4, 0],[3, 4.5, 0]];

export default function App() {
  const [currentOrder, setCurrentOrder] = useState([0, 1, 2]);
  const handleButtonClick = () => {
    setCurrentOrder(prevOrder => [
      prevOrder[2],
      prevOrder[0],
      prevOrder[1]
      ]);
  };
  return (
    <Canvas camera={{ position: [0, 0, 13], fov: 25 }}>
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1} />
      <Physics debug interpolate gravity={[0, -40, 0]} timeStep={1 / 60}>
      {currentOrder.map((originalCardIndex, displaySlotIndex) => (
          <Band
          key={originalCardIndex}
          targetPosition={ORIGINAL_CARD_LAYOUT[displaySlotIndex]}
          />
          ))}
      <mesh position={[0, -2.25, 0]} onClick={handleButtonClick}>
          <boxGeometry args={[1.8, 0.6, 0.2]} /> {/* Dimensions of the button */}
          <meshPhongMaterial color="hotpink" /> {/* Material for the button */}
          <Text
            position={[0, 0, 0.11]} // Position the text slightly in front of the box
            fontSize={0.2}          // Font size for the text
            color="white"           // Color of the text
            anchorX="center"        // Center the text horizontally
            anchorY="middle"        // Center the text vertically
          >
            Revolve Cards
          </Text>
        </mesh>
      </Physics>
    </Canvas>
  );
}

function Band({targetPosition}) {
  const band = useRef(), fixed = useRef(), j1 = useRef(), j2 = useRef(), j3 = useRef(), card = useRef() // prettier-ignore
  const vec = new THREE.Vector3(), ang = new THREE.Vector3(), rot = new THREE.Vector3(), dir = new THREE.Vector3() // prettier-ignore
  const { width, height } = useThree((state) => state.size)
  const [curve] = useState(() => new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]))
  const [dragged, drag] = useState(false)
  const [isMoving, setIsMoving] = useState(false)
  const [currentRenderPosition] = useState(() => new THREE.Vector3(...targetPosition))

  useRopeJoint(fixed, j1, [[0, 0, 0], [0, 0, 0], 1]) // prettier-ignore
  useRopeJoint(j1, j2, [[0, 0, 0], [0, 0, 0], 1]) // prettier-ignore
  useRopeJoint(j2, j3, [[0, 0, 0], [0, 0, 0], 1]) // prettier-ignore
  useSphericalJoint(j3, card, [[0, 0, 0], [0, 1.25, 0]]) // prettier-ignore

  useEffect(() => {
    if (fixed.current) {
      const currentFixedThreeVector = new THREE.Vector3().copy(fixed.current.translation());
      const targetVec = new THREE.Vector3(...targetPosition);
      if (!currentFixedThreeVector.equals(targetVec)) {
        setIsMoving(true);
      }
    }
  }, [targetPosition]);
  
  useFrame((state, delta) => {
    if (dragged) {
      vec.set(state.pointer.x, state.pointer.y, 0.5).unproject(state.camera)
      dir.copy(vec).sub(state.camera.position).normalize()
      vec.add(dir.multiplyScalar(state.camera.position.length()))
        ;[card, j1, j2, j3, fixed].forEach((ref) => ref.current?.wakeUp())
      card.current?.setNextKinematicTranslation({ x: vec.x - dragged.x, y: vec.y - dragged.y, z: vec.z - dragged.z })
    } else if (isMoving) {
      const targetVec = new THREE.Vector3(...targetPosition);
      const currentFixedTranslation = fixed.current?.translation();

    if (currentFixedTranslation) {
      currentRenderPosition.lerpVectors(currentFixedTranslation, targetVec, 0.05);
      fixed.current?.setNextKinematicTranslation(currentRenderPosition);
        fixed.current?.wakeUp();

    if (currentRenderPosition.distanceTo(targetVec) < 0.01) {
          setIsMoving(false); // Stop the animation
          currentRenderPosition.copy(targetVec);
          fixed.current?.setBodyType('fixed');
        } else {
          fixed.current?.setBodyType('kinematicPosition');
        }
      }
    }

    if (fixed.current && j1.current && j2.current && j3.current && card.current) {
      // Calculate catmul curve
      curve.points[0].copy(j3.current.translation())
      curve.points[1].copy(j2.current.translation())
      curve.points[2].copy(j1.current.translation())
      curve.points[3].copy(fixed.current.translation())
      band.current.geometry.setPoints(curve.getPoints(32))
      // Tilt it back towards the screen
      ang.copy(card.current.angvel())
      rot.copy(card.current.rotation())
      card.current.setAngvel({ x: ang.x, y: ang.y - rot.y * 0.25, z: ang.z })
    }
  })

  return (
    <>
        <RigidBody position={currentRenderPosition} ref={fixed} angularDamping={2} linearDamping={2} type={isMoving ? 'kinematicPosition' : 'fixed'} />
        <RigidBody position={[0.5, 0, 0]} ref={j1} angularDamping={2} linearDamping={2}>
          <BallCollider args={[0.1]} />
        </RigidBody>
        <RigidBody position={[1, 0, 0]} ref={j2} angularDamping={2} linearDamping={2}>
          <BallCollider args={[0.1]} />
        </RigidBody >
        <RigidBody position={[1.5, 0, 0]} ref={j3} angularDamping={2} linearDamping={2}>
          <BallCollider args={[0.1]} />
        </RigidBody >
        <RigidBody position={[2, 0, 0]} ref={card} angularDamping={2} linearDamping={2} type={dragged ? 'kinematicPosition' : 'dynamic'} >
          <CuboidCollider args={[0.8, 1.125, 0.01]} />
          <mesh
            onPointerUp={(e) => (e.target.releasePointerCapture(e.pointerId), drag(false))}
            onPointerDown={(e) => (e.target.setPointerCapture(e.pointerId), drag(new THREE.Vector3().copy(e.point).sub(vec.copy(card.current.translation()))))}>
            <planeGeometry args={[0.8 * 2, 1.125 * 2]} />
            <meshBasicMaterial transparent opacity={0.25} color="white" side={THREE.DoubleSide} />
          </mesh>
        </RigidBody >
      <mesh ref={band}>
        <meshLineGeometry />
        <meshLineMaterial transparent opacity={0.25} color="white" depthTest={false} resolution={[width, height]} lineWidth={1} />
      </mesh>
    </>
  );
}