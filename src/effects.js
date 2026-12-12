import * as T from 'three'

// Short-lived click responses: sparkle bursts, a gift lid popping off, and a
// soft halo that marks whatever the pointer (or keyboard) is on.
const MAX = 900
const vertex=`
  attribute vec3 color; attribute float size; attribute float alpha;
  uniform float pixels;
  varying vec3 vColor; varying float vAlpha;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vColor=color; vAlpha=alpha;
    gl_PointSize=clamp(size*pixels*600./max(1.,-mv.z),0.,96.);
    gl_Position=projectionMatrix*mv;
  }
`
const fragment=`
  varying vec3 vColor; varying float vAlpha;
  void main(){
    vec2 p=gl_PointCoord-.5;
    float r=length(p);
    float core=1.-smoothstep(0.,.5,r);
    float cross=max(1.-smoothstep(0.,.06,abs(p.x)),1.-smoothstep(0.,.06,abs(p.y)))*(1.-smoothstep(.1,.5,r));
    float a=(core*core+cross*.7)*vAlpha;
    if(a<.01)discard;
    gl_FragColor=vec4(vColor*(1.+core),a);
  }
`

export function makeEffects(reduce) {
  const root=new T.Group()
  const positions=new Float32Array(MAX*3), colors=new Float32Array(MAX*3)
  const sizes=new Float32Array(MAX), alphas=new Float32Array(MAX)
  const velocity=new Float32Array(MAX*3), life=new Float32Array(MAX), span=new Float32Array(MAX), base=new Float32Array(MAX)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('size',new T.BufferAttribute(sizes,1).setUsage(T.DynamicDrawUsage))
  geometry.setAttribute('alpha',new T.BufferAttribute(alphas,1).setUsage(T.DynamicDrawUsage))
  const material=new T.ShaderMaterial({uniforms:{pixels:{value:1}},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})
  const points=new T.Points(geometry,material)
  points.frustumCulled=false
  root.add(points)
  let cursor=0, alive=0

  const halo=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([0,0,0],3))
    .setAttribute('color',new T.Float32BufferAttribute([1,.9,.7],3))
    .setAttribute('size',new T.Float32BufferAttribute([1],1))
    .setAttribute('alpha',new T.Float32BufferAttribute([.9],1)),material)
  halo.visible=false
  halo.frustumCulled=false
  root.add(halo)
  let haloTarget=0, haloScale=0

  const lids=[]
  const lidGeometry=new T.BoxGeometry(1,1,1)
  const tmp=new T.Color()

  function spawn(origin,palette,{count=40,speed=3,size=.55,lifeTime=1.2,up=1.2}={}) {
    const n=reduce?Math.ceil(count/4):count
    for(let k=0;k<n;k++){
      const i=cursor
      cursor=(cursor+1)%MAX
      positions.set([origin.x,origin.y,origin.z],i*3)
      const theta=Math.random()*Math.PI*2, phi=Math.acos(Math.random()*2-1)
      const v=reduce?0:speed*(.35+Math.random()*.65)
      velocity[i*3]=Math.sin(phi)*Math.cos(theta)*v
      velocity[i*3+1]=Math.cos(phi)*v+(reduce?0:up)
      velocity[i*3+2]=Math.sin(phi)*Math.sin(theta)*v
      tmp.set(palette[k%palette.length])
      colors.set([tmp.r,tmp.g,tmp.b],i*3)
      base[i]=size*(.45+Math.random()*.9)*(reduce?2:1)
      span[i]=lifeTime*(.6+Math.random()*.6)*(reduce?.8:1)
      life[i]=0
    }
    alive=Math.min(MAX,alive+n)
  }

  function lid(matrix,color) {
    const mesh=new T.Mesh(lidGeometry,new T.MeshStandardMaterial({color,roughness:.45,metalness:.35,transparent:true}))
    matrix.decompose(mesh.position,mesh.quaternion,mesh.scale)
    const size=Math.max(mesh.scale.x,mesh.scale.z)
    mesh.position.y+=mesh.scale.y*.5
    mesh.scale.set(mesh.scale.x*1.08,mesh.scale.y*.22,mesh.scale.z*1.08)
    root.add(mesh)
    lids.push({mesh,t:0,size,spin:(Math.random()<.5?-1:1)*(1.6+Math.random()),start:mesh.position.clone()})
  }

  function frame(dt,pixels) {
    material.uniforms.pixels.value=pixels
    if(alive>0){
      let any=0
      for(let i=0;i<MAX;i++){
        if(span[i]<=0)continue
        life[i]+=dt
        const k=life[i]/span[i]
        if(k>=1){span[i]=0;alphas[i]=0;sizes[i]=0;continue}
        any++
        velocity[i*3+1]-=dt*2.2
        const drag=Math.exp(-dt*1.8)
        velocity[i*3]*=drag; velocity[i*3+2]*=drag
        positions[i*3]+=velocity[i*3]*dt
        positions[i*3+1]+=velocity[i*3+1]*dt
        positions[i*3+2]+=velocity[i*3+2]*dt
        alphas[i]=Math.sin(Math.min(1,k*6)*Math.PI/2)*(1-k)*(1-k)
        sizes[i]=base[i]*(1-k*.4)*(.8+.2*Math.sin(life[i]*30+i))
      }
      alive=any
      for(const name of ['position','color','size','alpha'])geometry.attributes[name].needsUpdate=true
    }
    for(let n=lids.length-1;n>=0;n--){
      const item=lids[n]
      item.t+=dt
      const k=Math.min(1,item.t/1.5)
      const lift=reduce?0:(1-Math.pow(1-k,3))*item.size*2.4
      item.mesh.position.copy(item.start).y+=lift
      if(!reduce){
        item.mesh.rotation.z=item.spin*k*.9
        item.mesh.rotation.x=item.spin*k*.4
      }
      item.mesh.material.opacity=k<.55?1:1-(k-.55)/.45
      if(k>=1){
        root.remove(item.mesh)
        item.mesh.material.dispose()
        lids.splice(n,1)
      }
    }
    haloScale=T.MathUtils.damp(haloScale,haloTarget,12,dt)
    halo.visible=haloScale>.02
    halo.geometry.attributes.size.array[0]=haloScale
    halo.geometry.attributes.size.needsUpdate=true
  }

  return {
    root, spawn, lid, frame,
    hover(position,size,color='#ffe6b8') {
      if(!position){haloTarget=0;return}
      halo.position.copy(position)
      tmp.set(color)
      halo.geometry.attributes.color.array.set([tmp.r,tmp.g,tmp.b])
      halo.geometry.attributes.color.needsUpdate=true
      haloTarget=size
    },
    dispose() {
      for(const item of lids)item.mesh.material.dispose()
      lidGeometry.dispose()
      geometry.dispose()
      halo.geometry.dispose()
      material.dispose()
    },
  }
}
