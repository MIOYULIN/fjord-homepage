import * as T from 'three'
import {rough,noise,ramp} from './relief.js'

export function coast(x,z){
  const line=6.4+.48*x+2.9*rough(x*.054,z*.055)
  const cliff=ramp(12,22,x+noise(x*.07,z*.07)*6+z*.16)
  return .18*(z+line)+cliff*(18+rough(x*.086,z*.08)*9)+rough(x*.7,z*.62)*.19
}

function meadow(x,z){
  const stream=x-6*Math.sin(z*.19)-.15*z
  const slope=ramp(3,34,Math.abs(stream))
  const hill=rough(x*.026,z*.028)*9+rough(x*.082,z*.11)*1.35
  return -.42+ramp(.95,3.7,Math.abs(stream))*.94+slope*(10+hill)+
    Math.max(-z-41,0)*(.13+.084*noise(x*.021,z*.008))+.17*rough(x*.7,z*.9)
}

function gorge(x,z){
  const channel=x+4.3*Math.sin(.095*z)+2.2*noise(.013*x,.067*z)
  const d=Math.abs(channel)+rough(x*.15,z*.057)*2.4
  const cliffs=ramp(8,16,d)**.52
  const ledges=3.3*noise(.07*x,.1*z)+rough(.067*x,.03*z)*12
  return -.88+.23*d+cliffs*(20+ledges)+ramp(17,32,d)*16+rough(x*.6,z*.6)*.53
}

function woods(x,z){
  const bend=x+Math.cos(z*.22)*2
  return -.62+.09*Math.abs(bend)+ramp(1.8,4.5,Math.abs(bend))*.69+
    rough(x*.09,z*.065)*1.49+rough(x*.6,z*.7)*.25+Math.max(0,-z-23)*.083
}

function snow(x,z){
  const arc=Math.abs(x-.22*z)+.24*Math.max(0,-z-33)
  return Math.max(.38*(z+9.6+.48*x)+rough(.16*x,.12*z)*1.28,
    -4+ramp(27,80,arc)*(24+rough(x*.036,z*.034)*17))+.18*rough(x*.42,z*.36)
}

// A folded wall can overhang the channel; a height field alone cannot.
function* escarpment({scene,material,small},side){
  const rows=small?80:156,cols=small?144:258
  const wall=new T.PlaneGeometry(1,1,cols,rows),p=wall.attributes.position
  for(let i=0;i<=cols;i++){
    const z=-104*(i/cols)**1.54,channel=-4.3*Math.sin(.095*z)-2.2*noise(0,.067*z)
    const height=17+rough(.09*side,z*.056)*9+side*3
    const buttress=rough(z*.088,side)*2.5+Math.abs(noise(z*.32,side))
    for(let j=0;j<=rows;j++){
      const y=height*(1-j/rows)-1.2
      const bed=y+.11*z+1.2*noise(.05*z,side)
      const lip=.52*Math.tanh(5*noise(bed*1.17,side))+.27*noise(.48*bed,side)
      const depth=8.8+.086*y+buttress+lip+rough(.55*z,bed*.34)*.65
      p.setXYZ(j*(cols+1)+i,channel+side*depth,y,z)
    }
    if(i%7===0)yield
  }
  wall.computeVertexNormals()
  if(side>0){
    const n=wall.attributes.normal
    for(let i=0;i<n.array.length;i++)n.array[i]*=-1
  }
  const mesh=new T.Mesh(wall,material('shale'))
  mesh.layers.enable(1);scene.add(mesh)
}

export function* hinterland(env,patch){
  const {kind,scene,material,small,r,add,ridge,uniforms}=env
  const ground=[null,coast,meadow,gorge,woods,snow][kind]
  const ridgeAngles=[0,0,.23,-.05,-.3,.34]
  if(ridge)ridge.rotation.y=ridgeAngles[kind]
  if(kind===5){ridge.scale.set(1.15,1.12,.9);uniforms.sun.value.set(-.32,.33,-1).normalize()}
  if(kind===1)uniforms.sun.value.set(-.36,.083,-1).normalize()
  const w=small?95:184
  for(const [far,near,width] of [[-240,-58,148],[-58,-18,66],[-18,2,32]]){
    yield* patch(scene,material('ground'),-width,width,far,near,near===2?w*2:w,Math.floor(w*.71),ground,near>=-18)
  }
  if(kind===1){
    for(const [x,z,w,h] of [[-.95,-6.1,.63,.47],[.62,-7.49,.47,.36],[.82,-7.89,.24,.22],[-.37,-6.34,.21,.16]]){
      add('rock',2,x,ground(x,z),z,w,h,.75*w,x*2.56,.93)
    }
    for(const [x,z,size] of [[-38,-70,12],[-30,-67,5],[-49,-77,7],[9,-105,9],[-62,-87,3]]){
      const stack=(a,b)=>{
        const dist=Math.hypot(a-x,(b-z)*1.4)/size
        return -2+size*ramp(1.2,.4,dist+.38*rough(a*.3,b*.24))**.52*(.96+rough(.2*a,.17*b)*.47)
      }
      yield* patch(scene,material('rock'),x-size*2,x+size*2,z-size*2,z+size*2,62,55,stack)
    }
  }
  if(kind===3){
    for(const s of [-1,1])yield* escarpment(env,s)
  }
  if(kind===5){
    // The fractured terminus is a continuous ridge behind the calved ice.
    const terminus=(x,z)=>{
      const front=-z-89+12*rough(x*.045,z*.04)-x*.24
      const crack=1-Math.abs(noise(x*.27,z*.06))
      return -2+ramp(-1,4,front)*(10+9*rough(x*.039,z*.05)+5*crack**3+front*.16)
    }
    yield* patch(scene,material('ice'),-95,95,-153,-51,small?136:290,small?69:137,terminus)
    for(let i=0;i<148;i++){
      const x=(r()-.5)*81,z=-14-r()*86
      const w=.25+r()**3*(z< -48?4:1.6)
      if(ground(x,z)<-.25)add('ice',w>1?1:0,x,-.1,z,w,w*(.18+.54*r()),w*.62,r()*6,.87+r()*.14)
    }
  }
  for(let j=0;j<(small?1450:3900);j++){
    if(j%130===0)yield
    const z=-2-77*r()**2,x=(r()-.5)*(12-z*1.63), y=ground(x,z)
    if(y<-.23)continue
    const cover=rough(x*.24,z*.13)
    const a=.049+r()**3*(kind===5?1.22:.66)
    if((kind===4||kind===2)&&cover>-.26&&y>.05&&-z<32){
      const h=.16+r()*.36
      add('tuft',!small&&z>-7?1:0,x,y,z,h*1.44,h,h*1.24,r()*6,.75+r()*.54)
    }else if(j%3===0 && (kind!==2||y<1)){
      add('rock',a>.52&&z>-9&&Math.abs(x)<6?2:a>.34&&z>-22?1:0,x,y,z,a,a*(.43+r()*.39),a*.76,r()*6,.53+r()*.61)
    }
  }
  if(kind!==2&&kind!==4)return
  const count=kind===4?980:570
  for(let j=0;j<count;j++){
    if(j%110===0)yield
    const z=-10-r()*97,x=(r()-.5)*115,y=ground(x,z),forest=kind===4
    const h=forest?7+r()*17:4+r()*7
    if(y<.23||Math.abs(x)<(forest?3.6:12)||(!forest&&(y<6||z>-32)))continue
    const level=z< -41||Math.abs(x)>29?0:1
    add('fir',level,x,y-.21,z,h*.83,h,h*.83,r()*6,.62+r()*.76)
  }
  if(kind===4)for(const [x,z,h] of [[-7,-11,15],[8,-14,18],[-10,-16,21],[5,-18,14],[-5.8,-22,12]]){
    add('fir',2,x,ground(x,z)-.25,z,h,h,h,r()*6,1.3)
  }
}
