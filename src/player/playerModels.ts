import * as THREE from 'three';

/** Things made of plain coloured boxes: weapons in the hand, the flags on Sultan Bhai's SUV. People are in src/people. */
export const playerMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
