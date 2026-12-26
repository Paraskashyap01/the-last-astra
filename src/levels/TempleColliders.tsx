import { CuboidCollider, CylinderCollider, RigidBody } from '@react-three/rapier';
import { SCENE_LAYOUT } from '../config/sceneLayout';

/**
 * Simplified static Rapier physics colliders matching the main courtyard,
 * dais, SacredPedestal, pillars, statues, South gatehouse, North overlook,
 * West covered gallery + Meditation Chamber (including low lintel headroom ceiling),
 * East stairway ramp + elevated viewpoint, and perimeter boundaries.
 */
export function TempleColliders() {
  const [px, , pz] = SCENE_LAYOUT.pedestalPos;

  return (
    <group name="temple_static_colliders">
      {/* ================================================================= */}
      {/* MAIN COURTYARD FLOOR, DAIS, STEPS & PEDESTAL                      */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_main_courtyard">
        {/* Main circular slab top at y = 0.0 */}
        <CylinderCollider args={[0.25, 11.4]} position={[0, -0.25, 0]} />
        {/* Inner stone band top at y = 0.06 */}
        <CylinderCollider args={[0.03, 3.65]} position={[px, 0.03, pz]} />
        {/* Octagonal dais top at y = 0.28 */}
        <CylinderCollider args={[0.12, 2.52]} position={[px, 0.16, pz]} />
        {/* Carved tier under pedestal top at y = 0.44 */}
        <CylinderCollider args={[0.08, 1.94]} position={[px, 0.36, pz]} />
        {/* Smooth dais entry steps */}
        <CuboidCollider args={[1.05, 0.085, 0.26]} position={[px, 0.09, pz + 2.68]} />
        <CuboidCollider args={[0.92, 0.085, 0.26]} position={[px, 0.26, pz + 2.26]} />
        {/* SacredPedestal central solid cylinder blocking walking into DIVYADHANU */}
        <CylinderCollider args={[0.68, 1.15]} position={[px, 1.05, pz]} />
      </RigidBody>

      {/* ================================================================= */}
      {/* EXISTING COURTYARD PILLARS, TORANA, STATUES & PROPS               */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_courtyard_architecture">
        {/* Rear Torana archway pillars & wing walls */}
        <CylinderCollider args={[2.8, 0.56]} position={[-2.1, 2.8, -6.3]} />
        <CylinderCollider args={[2.8, 0.56]} position={[3.2, 2.8, -6.3]} />
        <CuboidCollider args={[1.2, 1.65, 0.46]} position={[-4.1, 1.65, -6.05]} />
        <CuboidCollider args={[1.05, 1.25, 0.46]} position={[4.9, 1.25, -6.05]} />

        {/* Left colonnade pillars */}
        <CylinderCollider args={[2.6, 0.48]} position={[-4.65, 2.6, 2.75]} />
        <CylinderCollider args={[2.6, 0.48]} position={[-5.3, 2.6, -0.4]} />
        <CylinderCollider args={[1.4, 0.48]} position={[-4.15, 1.4, -3.6]} />

        {/* Right colonnade pillars */}
        <CylinderCollider args={[2.6, 0.48]} position={[5.45, 2.6, -2.5]} />
        <CylinderCollider args={[1.4, 0.48]} position={[5.95, 1.4, 1.6]} />
        <CylinderCollider args={[1.4, 0.48]} position={[4.45, 1.4, -5.6]} />
        <CylinderCollider args={[2.6, 0.48]} position={[5.95, 2.6, 4.95]} />

        {/* Guardian elephants & fallen guardian/column */}
        <CuboidCollider args={[0.72, 0.9, 1.1]} position={[-3.25, 0.9, -4.1]} />
        <CuboidCollider args={[0.72, 0.9, 1.1]} position={[4.3, 0.9, -4.1]} />
        <CylinderCollider args={[0.9, 0.68]} position={[-6.4, 0.9, -3.9]} />

        {/* Torches */}
        <CylinderCollider args={[1.0, 0.25]} position={[-1.63, 1.0, -2.25]} />
        <CylinderCollider args={[1.0, 0.25]} position={[3.17, 1.0, -2.1]} />
        <CylinderCollider args={[1.0, 0.25]} position={[-1.35, 1.0, -5.1]} />
        <CylinderCollider args={[1.0, 0.25]} position={[2.45, 1.0, -5.1]} />

        {/* Courtyard perimeter arc walls sealing corners outside the 4 open portals */}
        {/* North-West quadrant wall */}
        <CuboidCollider args={[3.4, 1.1, 0.55]} position={[-7.6, 0.9, -7.2]} rotation={[0, -0.78, 0]} />
        {/* North-East quadrant wall */}
        <CuboidCollider args={[3.4, 1.1, 0.55]} position={[7.6, 0.9, -7.2]} rotation={[0, 0.78, 0]} />
        {/* South-West quadrant wall */}
        <CuboidCollider args={[3.4, 1.1, 0.55]} position={[-7.6, 0.9, 7.2]} rotation={[0, 0.78, 0]} />
        {/* South-East quadrant wall */}
        <CuboidCollider args={[3.4, 1.1, 0.55]} position={[7.6, 0.9, 7.2]} rotation={[0, -0.78, 0]} />
      </RigidBody>

      {/* ================================================================= */}
      {/* SOUTH ENTRANCE CAUSEWAY & GATEHOUSE                               */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_south_wing">
        <CuboidCollider args={[4.8, 0.25, 8.6]} position={[0.4, -0.25, 17.6]} />
        {/* Flanking low parapet walls */}
        <CuboidCollider args={[0.46, 0.9, 5.8]} position={[-4.65, 0.9, 16.0]} />
        <CuboidCollider args={[0.46, 0.9, 5.8]} position={[5.45, 0.9, 16.0]} />
        {/* South Torana pillars */}
        <CylinderCollider args={[2.8, 0.62]} position={[-3.35, 2.8, 21.5]} />
        <CylinderCollider args={[2.8, 0.62]} position={[4.15, 2.8, 21.5]} />
        {/* Rear closing barrier wall behind South Torana */}
        <CuboidCollider args={[7.25, 1.2, 0.5]} position={[0.4, 1.2, 25.4]} />
        <CuboidCollider args={[0.5, 1.2, 2.6]} position={[-4.65, 1.2, 23.4]} />
        <CuboidCollider args={[0.5, 1.2, 2.6]} position={[5.45, 1.2, 23.4]} />
      </RigidBody>

      {/* ================================================================= */}
      {/* NORTH BROKEN STAIRS & LOWER CLIFF OVERLOOK TERRACE                */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_north_wing">
        {/* Smooth sloped ramp matching the 5 rear broken steps descending -Z */}
        <CuboidCollider
          args={[2.55, 0.2, 2.2]}
          position={[0.45, -0.78, -11.45]}
          rotation={[-0.315, 0, 0]}
        />
        {/* Lower terrace slab top at y = -1.31 */}
        <CuboidCollider args={[7.1, 0.25, 4.4]} position={[0.45, -1.56, -17.2]} />
        {/* North edge parapet & side rails preventing cliff falls */}
        <CuboidCollider args={[7.0, 0.85, 0.36]} position={[0.45, -0.65, -21.25]} />
        <CuboidCollider args={[0.36, 0.85, 4.3]} position={[-6.25, -0.65, -17.2]} />
        <CuboidCollider args={[0.36, 0.85, 4.3]} position={[7.15, -0.65, -17.2]} />
        {/* Small offering altar */}
        <CuboidCollider args={[0.9, 0.45, 0.55]} position={[0.45, -0.86, -19.8]} />
      </RigidBody>

      {/* ================================================================= */}
      {/* WEST COVERED GALLERY & MEDITATION CHAMBER                         */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_west_wing">
        {/* Corridor floor */}
        <CuboidCollider args={[3.2, 0.25, 2.6]} position={[-12.6, -0.25, 0]} />
        {/* Gallery side walls */}
        <CuboidCollider args={[2.8, 1.35, 0.36]} position={[-12.6, 1.35, -2.85]} />
        <CuboidCollider args={[2.8, 1.35, 0.36]} position={[-12.6, 1.35, 2.85]} />
        {/* LOW LINTEL CEILING (underside y = 1.50m): enforces crouch to pass & headroom check! */}
        <CuboidCollider args={[0.8, 0.48, 2.9]} position={[-12.6, 1.98, 0]} />
        {/* Meditation Chamber floor */}
        <CylinderCollider args={[0.25, 6.4]} position={[-19.8, -0.25, 0]} />
        {/* Central meditation dais (low step-up cylinder) */}
        <CylinderCollider args={[0.14, 1.32]} position={[-19.8, 0.14, 0]} />
        {/* Meditation Chamber surrounding pillars */}
        {Array.from({ length: 6 }, (_, i) => {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          return (
            <CylinderCollider
              key={`mc_col_p_${i}`}
              args={[2.1, 0.42]}
              position={[-19.8 + Math.cos(a) * 5.05, 2.1, Math.sin(a) * 5.05]}
            />
          );
        })}
        {/* Curved perimeter barrier walls */}
        {[0.55, 1.15, 1.75, 2.35, 2.95, 3.55, 4.15, 4.75, 5.35].map((a, i) => (
          <CuboidCollider
            key={`mc_col_w_${i}`}
            args={[1.9, 1.1, 0.36]}
            position={[-19.8 + Math.cos(a) * 6.05, 0.9, Math.sin(a) * 6.05]}
            rotation={[0, -a + Math.PI / 2, 0]}
          />
        ))}
      </RigidBody>

      {/* ================================================================= */}
      {/* EAST STAIRWAY RAMP & ELEVATED CLIFF VIEWPOINT                     */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_east_wing">
        {/* Lower East landing */}
        <CuboidCollider args={[1.8, 0.25, 2.6]} position={[11.2, -0.25, 0]} />
        {/* Smooth sloped stairway ramp climbing 0.0 -> 1.68m along +X */}
        <CuboidCollider
          args={[2.75, 0.18, 2.25]}
          position={[14.7, 0.72, 0]}
          rotation={[0, 0, 0.32]}
        />
        {/* Stair cheek walls */}
        <CuboidCollider args={[2.9, 0.75, 0.32]} position={[14.7, 1.15, -2.48]} rotation={[0, 0, 0.31]} />
        <CuboidCollider args={[2.9, 0.75, 0.32]} position={[14.7, 1.15, 2.48]} rotation={[0, 0, 0.31]} />
        {/* Elevated viewpoint floor top at y = +1.68m */}
        <CuboidCollider args={[4.3, 0.25, 5.7]} position={[21.4, 1.43, 0]} />
        {/* Parapet railing enclosing elevated viewpoint */}
        <CuboidCollider args={[0.36, 0.85, 5.7]} position={[25.35, 2.22, 0]} />
        <CuboidCollider args={[4.3, 0.85, 0.36]} position={[21.4, 2.22, -5.35]} />
        <CuboidCollider args={[4.3, 0.85, 0.36]} position={[21.4, 2.22, 5.35]} />
        {/* Corner lookout pillars */}
        <CylinderCollider args={[2.0, 0.4]} position={[24.6, 3.68, -4.6]} />
        <CylinderCollider args={[2.0, 0.4]} position={[24.6, 3.68, 4.6]} />
      </RigidBody>

      {/* ================================================================= */}
      {/* PHASE 2.1 TRAVERSAL TEST OBSTACLES (Vault + Ledge Climb)          */}
      {/* ================================================================= */}
      <RigidBody type="fixed" colliders={false} name="col_traversal_obstacles">
        {/* Vaultable low broken stone wall #1 (0.76m tall) */}
        <CuboidCollider args={[1.3, 0.38, 0.28]} position={[2.65, 0.38, 8.6]} />
        {/* Vaultable fallen carved stone pillar #2 (0.82m tall) */}
        <CuboidCollider args={[1.2, 0.41, 0.41]} position={[-2.75, 0.41, 7.6]} rotation={[0, 0.08, 0]} />
        {/* Climbable Elevated Temple Platform (top at y = 1.55m -> 1.60m rim) */}
        <CuboidCollider args={[1.95, 0.8, 1.65]} position={[-6.8, 0.8, 4.6]} />
      </RigidBody>
    </group>
  );
}
