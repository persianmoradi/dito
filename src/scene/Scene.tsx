import { Canvas } from "@react-three/fiber";
import { Hero3D } from "./Hero3D.tsx";

interface SceneProps {
  started: boolean;
  reduced: boolean;
  visible: boolean;
}

/** The transparent R3F canvas. Loaded lazily by Stage so the three.js chunk never blocks the intro. */
export default function Scene({ started, reduced, visible }: SceneProps) {
  return (
    <Canvas
      className="stage__canvas"
      aria-hidden="true"
      flat
      dpr={[1, 2]}
      frameloop={!visible ? "never" : reduced ? "demand" : "always"}
      camera={{ position: [0, 1.03, 13.7], rotation: [0, 0, 0], fov: 30, near: 0.1, far: 2000 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
    >
      <Hero3D reducedMotion={reduced} started={started} />
    </Canvas>
  );
}
