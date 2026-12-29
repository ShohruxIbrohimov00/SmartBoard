import * as THREE from "three";
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
let renderer;
export async function load(blob){
 const buffer=await blob.arrayBuffer();
 const manager=new THREE.LoadingManager();
 manager.setURLModifier(url=>{
   if(!url.startsWith("blob:")&&!url.startsWith("data:image/"))throw Error("Faqat fayl ichidagi teksturalar qo‘llanadi");
   return url;
 });
 const {scene:root}=await new GLTFLoader(manager).parseAsync(buffer,"");
 const scene=new THREE.Scene();
 const group=new THREE.Group();
 group.add(root);scene.add(group);
 const bounds=new THREE.Box3().setFromObject(root);
 if(bounds.isEmpty())throw Error("3D modelda geometriya yo‘q");
 const center=bounds.getCenter(new THREE.Vector3()),size=bounds.getSize(new THREE.Vector3()).length();
 root.position.sub(center);group.scale.setScalar(2.6/size);
 const eye=new THREE.PerspectiveCamera(40,16/9,.03,100);eye.position.z=3.8;
 const light=new THREE.DirectionalLight(0xffffff,2.7);light.position.set(3,6,5);
 scene.add(light,new THREE.HemisphereLight(0xffffff,0xc5cbd9,2.0));
 scene.background=new THREE.Color(0xffffff);
 if(!renderer){
   renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
   renderer.setSize(1600,900,false);
 }
 function draw(pose=[.18,-.32,1]){
   group.rotation.set(pose[0],pose[1],0,"YXZ");
   eye.zoom=pose[2];eye.updateProjectionMatrix();
   renderer.render(scene,eye);
 }
 function dispose(){
   root.traverse(n=>{
    n.geometry?.dispose();
    for(const m of [].concat(n.material||[])){
       Object.values(m).forEach(t=>{if(t?.isTexture){t.image?.close?.();t.dispose()}});
       m.dispose();
    }
   });
   scene.clear();
 }
 return {draw,dispose,canvas:renderer.domElement}
}
