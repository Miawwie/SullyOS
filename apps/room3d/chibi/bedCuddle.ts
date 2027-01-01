import * as T from 'three';
import type {ChibiVisitor} from './visitor';
import {contactSolver} from './socialContact';
import {closeFaceGap,faceSocialPoint} from './faceSocialContact';
import {hugHandContact,poseHugFingers} from './hugHands';

export const BED_CUDDLE=[['bed-hug','Peluk'],['bed-forehead-kiss','Cium Kening'],['bed-cheek-kiss','Cium Pipi'],['bed-kiss','Cium Bibir']] as const;
export type BedCuddle=typeof BED_CUDDLE[number][0];
export const BED_CUDDLE_SECONDS=8;

// Angka yang boleh disetel
const GAP=.5;   // jarak badan saat berhadapan
const LIFT=.55; // tinggi saat naik ke atas
const TOP=0;    // 0 = user yang di atas, 1 = karakter
const UP=new T.Vector3(0,1,0);
const smooth=T.MathUtils.smootherstep;

/** both = [user, karakter]. Panggil tiap frame SESUDAH pose tidur KEDUANYA direset. */
export function poseBedCuddle(action:BedCuddle,both:[ChibiVisitor,ChibiVisitor],time:number){
 if(!both[0].rig||!both[1].rig)return;
 const out=1-smooth(time,6.5,BED_CUDDLE_SECONDS);
 const near=smooth(time,0,1.6)*out,arms=smooth(time,.8,2.4)*out,kiss=smooth(time,2.2,3.4)*out;
 const update=()=>both.forEach(v=>v.root.updateWorldMatrix(true,true));
 const bone=(v:ChibiVisitor,n:string)=>v.rig!.bones[n].getWorldPosition(new T.Vector3());
 update();
 const hips=both.map(v=>bone(v,'hips'));
 const axes=both.map((v,i)=>bone(v,'head').sub(hips[i]).setY(0).normalize());
 const sep=hips[1].clone().sub(hips[0]).setY(0);
 const across=sep.clone().addScaledVector(axes[1],-sep.dot(axes[1])).normalize();
 if(across.lengthSq()<.5)across.crossVectors(UP,axes[1]).normalize();

 // Putar badan di sumbu panjangnya sampai dada menghadap target
 const roll=(i:number,target:T.Vector3,w:number)=>{
  const b=both[i].rig!.bones,axis=axes[i];
  const flat=(x:T.Vector3)=>x.addScaledVector(axis,-x.dot(axis)).normalize();
  const front=flat(new T.Vector3(0,0,1).applyQuaternion(b.chest.getWorldQuaternion(new T.Quaternion())));
  const goal=flat(target.clone());
  let angle=Math.atan2(front.clone().cross(goal).dot(axis),front.dot(goal));
  if(Math.abs(angle)>3)angle=Math.abs(angle);
  const delta=new T.Quaternion().setFromAxisAngle(axis,angle*w);
  const parent=b.hips.parent!.getWorldQuaternion(new T.Quaternion());
  b.hips.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
 };

 if(action==='bed-kiss'){
  const top=TOP,bottom=1-TOP;
  roll(top,UP.clone().negate(),near);
  const over=hips[bottom].clone().sub(hips[top]).setY(0).multiplyScalar(near);
  over.y=LIFT*smooth(time,0,1)*out;
  both[top].translatePose(over);
  update();
  const gap=faceSocialPoint(both[bottom],'mouth').sub(faceSocialPoint(both[top],'mouth'));
  gap.y+=.02;
  both[top].translatePose(gap.multiplyScalar(kiss));
 }else{
  roll(0,across,near);
  roll(1,across.clone().negate(),near);
  const move=across.clone().multiplyScalar(GAP).sub(sep).multiplyScalar(near/2);
  both[1].translatePose(move);
  both[0].translatePose(move.clone().negate());
  update();
  if(action==='bed-forehead-kiss'){
   // Karakter turun sampai keningnya sejajar bibir user
   const diff=faceSocialPoint(both[0],'mouth').sub(faceSocialPoint(both[1],'forehead'));
   both[1].translatePose(axes[1].clone().multiplyScalar(diff.dot(axes[1])*near));
   update();
   closeFaceGap(both[0],both[1],'home-forehead-kiss',kiss);
  }else if(action==='bed-cheek-kiss')closeFaceGap(both[0],both[1],'home-cheek-kiss',kiss);
 }
 update();

 // Kedua tangan dari keduanya melingkar ke punggung pasangan
 both.forEach((v,i)=>{
  const solve=contactSolver(v),chest=both[1-i].rig!.bones.chest;
  const ownQ=v.root.getWorldQuaternion(new T.Quaternion()),backQ=chest.getWorldQuaternion(new T.Quaternion());
  for(const side of ['L','R'] as const){
   const s=side==='L'?1:-1;
   const point=chest.localToWorld(new T.Vector3(-s*.3,i===0?-.14:-.3,-.36));
   const {direction,normal}=hugHandContact(side,i,arms,0,ownQ,backQ);
   solve?.({side,point,direction,normal},arms);
   poseHugFingers(v.rig!,side,time,i,arms,arms,0);
  }
  v.setActionExpression(action==='bed-hug'?'smiling':time>2.5&&time<6.5?'tender':'smiling',time);
  v.finishPose();
 });
}
