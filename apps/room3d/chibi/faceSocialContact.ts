import * as T from 'three';
import type {ChibiVisitor} from './visitor';
const indices=new WeakMap<T.BufferGeometry,Record<string,number>>();
export const isFaceSocial=(id:string)=>['home-kiss','home-cheek-kiss','home-forehead-kiss','home-forehead-touch'].includes(id);
/** Titik wajah per peran: 0 = yang mencium, 1 = yang dicium. */
const contactKind=(action:string,role:number)=>
 action==='home-cheek-kiss'?(role?'cheek':'mouth'):action==='home-forehead-kiss'?(role?'forehead':'mouth'):action;
/** Find the front skin surface at the mouth/cheek/forehead artwork position.
 * Uses the fitted mesh so body height/head size are retained, never bone stretching. */
export function faceSocialPoint(v:ChibiVisitor,kind:string){
 const spot=kind==='home-kiss'||kind==='mouth'?'mouth':kind==='cheek'?'cheek':'forehead';
 if(!v.rig){
  const head=v.getHeadWorldPosition();
  const [x,y,z]=spot==='mouth'?[0,-.12,.47]:spot==='cheek'?[.25,-.05,.42]:[0,.20,.47];
  return head.add(new T.Vector3(x,y,z).applyQuaternion(v.root.getWorldQuaternion(new T.Quaternion())));
 }
 const mesh=v.rig.mesh,g=mesh.geometry,p=g.attributes.position,uv=g.attributes.uv;
 let cached=indices.get(g);if(!cached){cached={};indices.set(g,cached);}
 if(cached[spot]===undefined){
  const [x,y]=spot==='mouth'?[237,326]:spot==='cheek'?[320,300]:[237,238];
  const targetU=x/472,targetV=1-y/472;let best=Infinity,index=0;
  for(let i=0;i<p.count;i++){
   if(p.getZ(i)<=0)continue;
   const error=(uv.getX(i)-targetU)**2*4+(uv.getY(i)-targetV)**2;
   if(error<best){best=error;index=i;}
  }
  cached[spot]=index;
 }
 v.root.updateWorldMatrix(true,true);v.rig.skeleton.update();
 const index=cached[spot],point=new T.Vector3().fromBufferAttribute(p,index).applyMatrix4(mesh.bindMatrix),world=new T.Vector3();
 // Use bone world matrices directly. SkinnedMesh.bindMatrixInverse is refreshed
 // by the renderer, so applyBoneTransform can otherwise read the previous frame.
 const joints=g.attributes.skinIndex,weights=g.attributes.skinWeight;
 for(let i=0;i<4;i++){
  const joint=joints.getComponent(index,i),weight=weights.getComponent(index,i);
  if(weight)world.add(point.clone().applyMatrix4(v.rig.skeleton.boneInverses[joint]).applyMatrix4(v.rig.skeleton.bones[joint].matrixWorld).multiplyScalar(weight));
 }
 return world;
}
/** Lower the taller partner with bent knees, keeping both soles grounded. */
export function alignFaceHeight(a:ChibiVisitor,b:ChibiVisitor,action:string,weight:number){
 if(!a.rig||!b.rig||weight<=0)return;
 const pa=faceSocialPoint(a,contactKind(action,0)),pb=faceSocialPoint(b,contactKind(action,1));
 const v=pa.y>pb.y?a:b,kind=contactKind(action,v===a?0:1),drop=Math.abs(pa.y-pb.y)*weight;
 if(drop<.002)return;
 const bones=v.rig!.bones,sole=()=>Math.min(...['L_foot','R_foot','L_toe','R_toe'].map(n=>bones[n].getWorldPosition(new T.Vector3()).y));
 const floor=sole(),initial=faceSocialPoint(v,kind).y;
 const base=Object.fromEntries(['L','R'].flatMap(side=>['thigh','shin','foot'].map(n=>[side+'_'+n,bones[side+'_'+n].quaternion.clone()])));
 const pose=(angle:number)=>{
  for(const side of ['L','R'])for(const [n,x] of [['thigh',-angle],['shin',2*angle],['foot',-angle]] as const)bones[side+'_'+n].quaternion.copy(base[side+'_'+n]).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),x));
  v.root.updateWorldMatrix(true,true);
  v.translatePose(new T.Vector3(0,floor-sole(),0));
  return initial-faceSocialPoint(v,kind).y;
 };
 let low=0,high=1.30;
 for(let i=0;i<12;i++){const mid=(low+high)/2;if(pose(mid)<drop)low=mid;else high=mid;}
 pose((low+high)/2);
}
export function closeFaceGap(a:ChibiVisitor,b:ChibiVisitor,action:string,weight:number){
 const pa=faceSocialPoint(a,contactKind(action,0)),pb=faceSocialPoint(b,contactKind(action,1)),delta=pb.sub(pa);delta.y=0;
 // Keep a small air gap at the skin; opposing head tilts keep noses apart.
 const gap=delta.length();if(gap<.012)return;
 delta.multiplyScalar(Math.min(.24,(gap-.012)/2)/gap*weight);
 a.translatePose(delta);b.translatePose(delta.clone().negate());
}
