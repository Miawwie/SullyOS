import * as T from 'three';
import type {ChibiVisitor} from './visitor';
import {contactSolver} from './socialContact';
import {closeFaceGap} from './faceSocialContact';

export const BED_CUDDLE=[['bed-hug','Peluk'],['bed-forehead-kiss','Cium Kening'],['bed-cheek-kiss','Cium Pipi'],['bed-kiss','Cium Bibir']] as const;
export type BedCuddle=typeof BED_CUDDLE[number][0];
export const BED_CUDDLE_SECONDS=8;
const FACE:Partial<Record<BedCuddle,string>>={'bed-forehead-kiss':'home-forehead-kiss','bed-cheek-kiss':'home-cheek-kiss','bed-kiss':'home-kiss'};
const ROLL=1;
const smooth=T.MathUtils.smootherstep;

/** Panggil tiap frame SESUDAH pose tiduran dasar diterapkan ulang. */
export function poseBedCuddle(action:BedCuddle,both:[ChibiVisitor,ChibiVisitor],time:number){
 if(!both[0].rig||!both[1].rig)return;
 const w=smooth(time,0,1.5)*(1-smooth(time,6.5,BED_CUDDLE_SECONDS));
 both.forEach(v=>v.root.updateWorldMatrix(true,true));
 const hips=both.map(v=>v.rig!.bones.hips.getWorldPosition(new T.Vector3()));
 const sides=both.map((v,i)=>Math.sign(v.root.worldToLocal(hips[1-i].clone()).x)||1);
 both.forEach((v,i)=>{
  v.rig!.bones.hips.quaternion.multiply(new T.Quaternion().setFromEuler(new T.Euler(0,ROLL*sides[i]*1.25*w,0)));
  v.root.updateWorldMatrix(true,true);
 });
 const face=FACE[action];
 if(face)closeFaceGap(both[0],both[1],face,w);
 both.forEach(v=>v.root.updateWorldMatrix(true,true));
 both.forEach((v,i)=>{
  const chest=both[1-i].rig!.bones.chest,q=chest.getWorldQuaternion(new T.Quaternion());
  const side=sides[i]>0?'R':'L',s=side==='L'?1:-1;
  contactSolver(v)?.({side,point:chest.localToWorld(new T.Vector3(-s*.3,-.15,-.36)),
   direction:new T.Vector3(-s,0,0).applyQuaternion(q),normal:new T.Vector3(0,0,-1).applyQuaternion(q),curl:.25},w);
  v.setActionExpression(face?'tender':'smiling',time);
  v.finishPose();
 });
}
