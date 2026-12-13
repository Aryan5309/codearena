import { Component, Suspense, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

class Subject3DErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function SubjectSculpture({ formType, primaryTone, secondaryTone, reducedMotion }) {
  const groupRef = useRef(null);

  useFrame((state) => {
    if (!groupRef.current || reducedMotion) return;
    groupRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.45) * 0.35 + 0.45;
  });

  return (
    <group ref={groupRef} rotation={[0.2, 0.45, 0]}>
      {/* Base stone plinth */}
      <mesh position={[0, -0.78, 0]}>
        <boxGeometry args={[2.1, 0.14, 2.1]} />
        <meshStandardMaterial color="#D9D5CB" roughness={0.8} metalness={0.04} />
      </mesh>

      {formType === 'cylinders' && (
        <group>
          <mesh position={[0, -0.35, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.42, 28]} />
            <meshStandardMaterial color="#20283D" roughness={0.5} metalness={0.18} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.34, 28]} />
            <meshStandardMaterial color={primaryTone} roughness={0.25} metalness={0.12} transparent opacity={0.82} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.52, 0.52, 0.28, 28]} />
            <meshStandardMaterial color={secondaryTone} roughness={0.6} />
          </mesh>
        </group>
      )}

      {formType === 'rings' && (
        <group>
          <mesh rotation={[Math.PI / 2.4, 0, 0]}>
            <torusGeometry args={[0.82, 0.08, 16, 48]} />
            <meshStandardMaterial color="#20283D" roughness={0.45} metalness={0.2} />
          </mesh>
          <mesh rotation={[-Math.PI / 3, 0.4, 0]}>
            <torusGeometry args={[0.56, 0.07, 16, 42]} />
            <meshStandardMaterial color={primaryTone} roughness={0.55} />
          </mesh>
          <mesh>
            <boxGeometry args={[0.42, 0.42, 0.42]} />
            <meshStandardMaterial color={secondaryTone} roughness={0.4} />
          </mesh>
        </group>
      )}

      {(formType === 'planes' || formType === 'strata' || formType === 'frames') && (
        <group>
          <mesh position={[-0.2, -0.35, 0]}>
            <boxGeometry args={[1.45, 0.16, 1.15]} />
            <meshStandardMaterial color="#20283D" roughness={0.48} metalness={0.18} />
          </mesh>
          <mesh position={[0.15, 0.05, 0.1]}>
            <boxGeometry args={[1.28, 0.14, 1.05]} />
            <meshStandardMaterial color={primaryTone} roughness={0.18} transparent opacity={0.78} />
          </mesh>
          <mesh position={[-0.1, 0.44, -0.1]}>
            <boxGeometry args={[0.92, 0.24, 0.85]} />
            <meshStandardMaterial color={secondaryTone} roughness={0.62} />
          </mesh>
        </group>
      )}

      {formType !== 'cylinders' &&
        formType !== 'rings' &&
        formType !== 'planes' &&
        formType !== 'strata' &&
        formType !== 'frames' && (
          <group>
            <mesh position={[-0.45, -0.25, 0.25]}>
              <boxGeometry args={[0.55, 0.85, 0.55]} />
              <meshStandardMaterial color="#20283D" roughness={0.48} metalness={0.2} />
            </mesh>
            <mesh position={[0.15, 0.15, -0.1]}>
              <boxGeometry args={[0.62, 1.25, 0.45]} />
              <meshStandardMaterial color={primaryTone} roughness={0.2} transparent opacity={0.82} />
            </mesh>
            <mesh position={[0.58, -0.05, 0.32]}>
              <boxGeometry args={[0.4, 0.9, 0.4]} />
              <meshStandardMaterial color={secondaryTone} roughness={0.6} />
            </mesh>
          </group>
        )}
    </group>
  );
}

export default function SubjectStage3D({ subject, reducedMotion, fallback }) {
  return (
    <div className="h-44 w-full border border-[#D9D5CB] bg-[#F2EFE7]">
      <Subject3DErrorBoundary fallback={fallback}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [2.8, 2.2, 2.9], fov: 34 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          frameloop={reducedMotion ? 'demand' : 'always'}
          className="h-full w-full"
        >
          <ambientLight intensity={0.9} color="#FFFDF9" />
          <directionalLight position={[4, 6, 4]} intensity={1.4} color="#FFFBF2" />
          <directionalLight position={[-3, 3, -3]} intensity={0.5} color="#CBD5E1" />
          <Suspense fallback={null}>
            <SubjectSculpture
              formType={subject.formType}
              primaryTone={subject.primaryTone}
              secondaryTone={subject.secondaryTone}
              reducedMotion={reducedMotion}
            />
          </Suspense>
        </Canvas>
      </Subject3DErrorBoundary>
    </div>
  );
}
