// Each camera key stores progress, screen centre, projected height, yaw, pitch and roll.
// Time and page position follow the same path in either direction.
const Film = (() => {
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, t) => a + (b - a) * t;
  function ease(a, b, t) {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }

  // Cubic interpolation with monotone tangents keeps the lens from overshooting at a stop.
  function path(keys, t) {
    let i = 0;
    while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
    const a = keys[Math.max(i - 1, 0)], b = keys[i], c = keys[i + 1], d = keys[Math.min(i + 2, keys.length - 1)];
    const dt = c[0] - b[0], k = clamp((t - b[0]) / dt);
    const tangent = (m, n) => m * n > 0 ? 2 * m * n / (m + n) : 0;
    return b.slice(1).map((v, j) => {
      const n = j + 1, slope = (c[n] - v) / dt;
      const left = a === b ? slope : tangent((v - a[n]) / (b[0] - a[0]), slope);
      const right = c === d ? slope : tangent(slope, (d[n] - c[n]) / (d[0] - c[0]));
      return mix(v, c[n], k * k * (3 - 2 * k)) + dt * k * (1 - k) * ((1 - k) * left - k * right);
    });
  }

  // Hold the silhouettes for a beat, then accelerate through each camera pass.
  const timing = [
    [0,0],[.083,.062],[.228,.265],[.318,.318],[.385,.37],
    [.456,.447],[.589,.617],[.661,.661],[.723,.705],
    [.87,.888],[.958,.958],[1,1]
  ];
  const cut = progress => path(timing,progress)[0];

  function compose(p, ratio, mobile, time, mouse) {
    const m = mobile, choose = (portrait, wide) => m ? portrait : wide;
    const cover = choose(Math.min(.31, ratio * .62), Math.min(.54, ratio * .41));
    const wave = Math.sin(time * .82), pan = mouse[0], tilt = mouse[1];
    const tooth = path([
      [0,choose(.5,.714),choose(.255,.416),cover,-.04,.02,-.025],
      [.046,choose(.53,.69),choose(.3,.438),cover*1.14,.11,-.06,-.12],
      [.113,.52,.45,choose(.64,1.08),.39,-.21,-.47],
      [.164,.31,.52,choose(1.11,1.73),.10,-.04,-.23],
      [.214,choose(-.94,-.55),.55,choose(1.8,2.96),-.4,.16,.28],
      [.25,-1.7,.58,3.8,-.52,.1,.36]
    ],p);
    tooth[1] += .009 * wave;
    tooth[3] += Math.sin(time*.54)*.058 + pan*.12;
    tooth[4] += tilt*.09;
    tooth[5] += wave*.031;

    // As the lens passes the paper, keep the large spade (27%, 20%) at the vanishing point.
    const ink = size => [.5 + .153*size/ratio, .5 + .30*size, size, 0,0,0];
    const cardHeight = choose(Math.min(.648,ratio*.847),.653);
    const king = path([
      [.133,.88,.62,.08,-1.33,-.18,.5],
      [.203,choose(.72,.725),.49,cardHeight*.68,-.82,-.26,.37],
      [.26,choose(.59,.57),.47,cardHeight*.94,-.3,-.17,.145],
      [.323,choose(.598,.55),.476,cardHeight,-.16,-.095,.079],
      [.367,choose(.598,.55),.485,cardHeight*1.035,.025,-.03,.026],
      [.426,choose(.5+.21/ratio,.57),choose(.69,.785),choose(.996,1.24),.105,-.134,-.1],
      [.447,choose(.5+.354/ratio,.61),choose(.816,.905),choose(1.29,1.55),.075,-.095,-.113],
      [.485,...ink(2.27)],
      [.516,...ink(4.3)],
      [.548,...ink(9.4)]
    ],p);
    const fan = ease(.172,.307,p);
    const align = ease(.36,.447,p);
    const ace = king.slice();
    ace[0] -= (.025+.188*fan-.137*align)*king[2]/ratio;
    ace[1] += king[2]*(.025+.021*fan);
    ace[2] *= .967;
    ace[3] -= .16-.095*align;
    ace[5] -= .37*fan-.326*align;
    const breathe = 1 - ease(.39,.485,p);
    for(const card of [king,ace]) {
      card[3] += (.035*wave+pan*.095)*breathe;
      card[4] += tilt*.09*breathe;
      card[1] += .005*wave*breathe;
    }

    // The projected number is locked to the rotating sphere, independently of the light.
    const radius = choose(Math.min(ratio*.81,.60),.67);
    const ball = path([
      [.495,.505,.513,.05,-2.16,-.02,-.48],
      [.513,.506,.506,.405,-1.98,.12,-.4],
      [.541,.501,.505,1.34,-1.37,.22,-.36],
      [.58,.39,.468,Math.max(radius*1.22,choose(.55,.82)),-.73,.13,-.23],
      [.655,.5,.477,radius,-.25,-.11,-.1],
      [.708,.542,.487,radius*1.04,.12,-.17,.04],
      [.768,.47,.519,choose(.87,1.38),1.09,-.31,.53],
      [.806,choose(-.12,.34),.49,choose(1.08,2.33),2.27,-.32,.8],
      [.868,choose(-1.6,-.935),.447,choose(1.8,2.98),3.49,-.13,1.11]
    ],p);
    ball[3] += .047*pan;
    ball[4] += .042*tilt;
    const queen = path([
      [.75,.72,.53,.17,-.55,.09,-.06],
      [.82,.68,.49,choose(.378,.48),-.34,.06,0],
      [.895,.528,.479,choose(.527,.646),-.16,-.018,0],
      [.956,.5,.465,choose(.60,.702),.015,-.029,0],
      [1,.5,.46,choose(.622,.72),.078,-.043,0]
    ],p);
    queen[3] += .032*wave + pan*.12;
    queen[4] += tilt*.065;
    // Every shot remains seekable even when the graphics context is unavailable.
    return {p,ratio,mobile,time,pan,tilt, tooth,ace,king,ball,queen,
      enamel:1-ease(.189,.231,p), paper:ease(.127,.187,p)*(1-ease(.519,.547,p)),
      pool:ease(.496,.508,p)*(1-ease(.853,.87,p)), chess:ease(.768,.824,p),
      water:1-ease(.09,.227,p), cloth:ease(.506,.554,p)*(1-ease(.756,.815,p)), board:ease(.756,.815,p)};
  }

  const plane = `#version 300 es
    layout(location=0) in vec2 point;
    out vec2 uv;
    void main() {
      uv=point;
      gl_Position=vec4((point-.5)*vec2(2.,-2.),.5,1.);
    }`;

  const shared = `#version 300 es
    precision highp float;
    uniform vec4 lens; // aspect, camera progress, seconds, portrait
    uniform vec2 cursor;
    uniform vec4 layers; // sea, felt, board, paper
    out vec4 pixel;
    float sq(float x) {return x*x;}
    mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    float spot(vec2 v) { return exp(-dot(v,v)); }
  `;

  const background = shared + `
    in vec2 uv;
    uniform sampler2D sea,cloth,board;
    uniform vec3 contact, pedestal;
    void main(){
      float aspect=lens.x, p=lens.y, t=lens.z, mobile=lens.w;
      vec2 q=uv;
      vec2 k=(uv-.5)*vec2(aspect,1.);
      vec3 navy=vec3(.009,.036,.096);
      vec3 c=navy;
      if(layers.x>.0){
        if(mobile>.5) q=vec2(.714+(uv.x-.5)*min(.565,aspect/1.065),uv.y/.61);
        q=(q-vec2(.66,.46))/(1.02+p*1.21)+vec2(.66,.46)-cursor*.008;
        vec2 st=(q-vec2(.707,.714))*vec2(1.,4.);
        float r=length(st);
        float waves=sin(r*95.-t*1.34-p*31.)*exp(-r*4.2)*smoothstep(.594,.695,q.y);
        q.y+=.0018*waves;
        vec3 ocean=texture(sea,q).rgb;
        ocean+=vec3(.23,.41,.69)*waves*smoothstep(.04,.18,ocean.b)*.103;
        float shaft=exp(-sq((q.x+.37*q.y-.92-.018*sin(t*.4))*6.));
        ocean+=vec3(.018,.056,.091)*shaft*(1.-smoothstep(.0,.73,q.y));
        c=mix(c,ocean,layers.x*(1.-smoothstep(.7,.851,q.y)*mobile));
      }
      if(layers.w>.0){
        vec2 delta=k-vec2(-.21*(1.-mobile),-.15)+cursor*.056;
        float haze=spot(delta*vec2(1.42,1.9));
        float beam=exp(-sq((k.x-.54*k.y+.23)*5.));
        vec3 room=vec3(.01,.027,.059)+haze*vec3(.083,.108,.146)+vec3(.15,.077,.022)*beam;
        c=mix(c,room,layers.w);
      }
      if(layers.y>.0){
        float slide=(p-.65);
        vec2 field=uv;
        if(mobile>.5)field=vec2(.382+(uv.x-.5)*aspect*.535,uv.y*1.13);
        field=(field-.5)*(.9-1.6*abs(slide))+.5+vec2(.315,.12)*slide;
        field-=cursor*.009;
        vec3 table=texture(cloth,field).rgb;
        table*=1.-.6*smoothstep(.56,.96,uv.y)*mobile;
        vec2 d=(uv-contact.xy)*vec2(aspect,1.)/contact.z;
        table*=1.-.93*spot((d-vec2(.04,-.018))*vec2(3.9,22.));
        table*=1.-.54*spot((d-vec2(-.18,-.026))*vec2(1.7,7.));
        c=mix(c,table,layers.y);
      }
      if(layers.z>.0){
        vec2 floorUV=uv;
        if(mobile>.5)floorUV=vec2(.235+(uv.x-.5)*aspect*.59,uv.y*1.1);
        float shift=p-.84;
        floorUV=(floorUV-vec2(.34,.45))*(.944-shift*.81)+vec2(.34,.45)+vec2(.2*shift,0.)-cursor*.018;
        vec3 glass=texture(board,floorUV).rgb;
        vec2 d=(uv-pedestal.xy)*vec2(aspect,1.)/pedestal.z;
        glass*=1.-.86*spot((d-vec2(.0,-.01))*vec2(3.8,22.));
        glass*=1.-.45*smoothstep(.53,.92,uv.y)*mobile;
        c=mix(c,glass,layers.z);
      }
      float edge=smoothstep(.28,.745,length((uv-.5)*vec2(.92,.8)));
      pixel=vec4(c*(1.-edge*.56),1.);
    }`;

  // Coordinate axes on the film plane point right and down. Positive Z faces the eye.
  const surface = `#version 300 es
    precision highp float;
    layout(location=0) in vec3 point;
    uniform vec4 lens;
    uniform vec4 shot;
    uniform vec3 angle;
    uniform highp int kind;
    uniform float mirror;
    out vec2 uv;
    out vec3 world;
    mat2 turn(float a) { return mat2(cos(a),sin(a),-sin(a),cos(a)); }
    void main(){
      uv=point.xy;
      vec3 v=vec3(uv-.5,point.z);
      if(kind==4)v.x*=.6666667;
      if(kind==1||kind==2){
        v.x*=.6666667;
        v.z=(.019-.14*v.x*v.x+.034*v.x*v.y)*clamp((.485-lens.y)*12.,0.,1.);
      }
      if(kind!=3){
        v.xz=turn(angle.x)*v.xz;
        v.yz=turn(angle.y)*v.yz;
        v.xy=turn(angle.z)*v.xy;
      }
      if(mirror>.0)v.y=-v.y;
      world=v;
      float w=1.-v.z*min(.86,.61*shot.z);
      vec2 position=(shot.xy-.5)*w+v.xy*vec2(1./lens.x,1.)*shot.z;
      gl_Position=vec4(position*vec2(2.,-2.),-v.z,w);
    }`;

  const material = shared + `
    in vec2 uv;
    in vec3 world;
    uniform highp int kind;
    uniform sampler2D paint;
    uniform vec4 shot;
    uniform vec3 angle;
    uniform float mirror;
    float stripe(float x,float w) {return exp(-sq(x/w));}
    void main(){
      float p=lens.y,t=lens.z;
      vec4 texel=texture(paint,uv);
      vec3 col=texel.rgb;
      float alpha=texel.a;
      if(kind==1||kind==2){
        // Gently curled stock with a warm raking key and softer focus at the far end.
        vec2 edge=abs((uv-.5)*vec2(.667,1.))-vec2(.296,.463);
        float dist=length(max(edge,0.))+min(0.,max(edge.x,edge.y))-.036;
        alpha=1.-smoothstep(-.0015,0.,dist);
        float focal=abs(uv.y-.236)+abs(uv.x-.224)*.61;
        float macro=smoothstep(.35,.454,p);
        float blur=smoothstep(.34,.84,focal)*macro*3.1+(kind==1?1.12:0.);
        col=texture(paint,uv,blur).rgb;
        float s=uv.x+.31*uv.y;
        float light=stripe(s-.25-.17*sin(15.*p+t*.35),.4);
        float glint=stripe(s-1.52+smoothstep(.2,.401,p)*1.6,.108);
        col*=vec3(1.,.992,1.028)*(.69+.44*light-.16*uv.y);
        col+=vec3(.17,.13,.076)*glint*(.25+col.r);
        col+=vec3(.31,.22,.11)*stripe(dist+.004,.002);
        col=mix(col,col*vec3(.45,.32,.24),smoothstep(.42,.91,focal)*macro*.89);
        if(kind==1)col*=.92-.69*smoothstep(.10,.37-.202*macro,uv.x-.32*uv.y*(1.-macro));
        col*=1.-.77*smoothstep(.5,.533,p);
      }else if(kind==3){
        // Analytic ray/sphere intersection. Only the ink rotates with the ball.
        vec2 v=(uv-.5)*2.;
        float r2=dot(v,v);
        if(r2>=1.) discard;
        vec3 n=vec3(v,sqrt(1.-r2));
        vec3 ink=n;
        ink.xz=turn(angle.x)*ink.xz;
        ink.yz=turn(angle.y)*ink.yz;
        ink.xy=turn(-angle.z)*ink.xy;
        // Re-use the original glass highlights without printing the number twice.
        vec2 at=(uv-.5)*.889+vec2(.500,.502);
        vec2 hole=(at-vec2(.391,.417))*vec2(1.,1.);
        float cover=1.-smoothstep(.213,.253,length(hole));
        vec3 clean=vec3(.018,.056,.134)+vec3(.05,.074,.128)*sq(.5-n.y);
        clean+=vec3(.08,.15,.28)*spot((n.xy+vec2(.57,.48))*vec2(3.2,3.8));
        col=mix(texture(paint,at).rgb,clean,cover);
        col=mix(col,vec3(.005,.021,.063),.17);
        col+=vec3(.057,.119,.22)*pow(1.-n.z,2.);
        float white=smoothstep(.877,.882,ink.z);
        vec2 loc=ink.xy*vec2(.948,1.);
        float outline=min(length(loc-vec2(0.,-.118))-.145,length(loc-vec2(0.,.123))-.164);
        float counters=min(length(loc-vec2(0.,-.127))-.064,length(loc-vec2(0.,.133))-.079);
        float mark=1.-smoothstep(-.003,.003,max(outline,-counters));
        vec3 ivory=vec3(.992,.986,.96)*(.63+.39*max(0.,dot(n,normalize(vec3(-.2,-.6,.83)))));
        col=mix(col,mix(ivory,vec3(.014,.019,.036),mark),white);
        vec3 reflected=reflect(vec3(0.,0.,-1.),n);
        vec2 uvLight=turn(.46)*(n.xy-vec2(-.34+.09*angle.x,-.77));
        col+=vec3(.58,.68,.86)*spot(uvLight*vec2(3.,21.));
        col+=vec3(.41,.69,1.)*spot((reflected.xy-vec2(.84,-.36))*vec2(13.,6.)) * max(0.,reflected.z);
        col+=vec3(.68,.46,.24)*spot((n.xy-vec2(.48,-.64))*vec2(22.,38.));
        col+=vec3(.34,.52,.86)*stripe(length(n.xy+vec2(-.02,.08))-.93,.014)*smoothstep(.63,.99,n.y);
        col+=vec3(.3,.55,.95)*stripe(length(n.xy)-.929,.02)*smoothstep(.65,.97,-n.y);
        col*=1.-.35*smoothstep(.76,1.,v.y);
        col*=.12+.88*smoothstep(.497,.528,p);
        alpha=1.-smoothstep(.994,1.,r2);
      }else{
        if(alpha<.1)discard;
        vec3 norm=normalize(cross(dFdx(world),dFdy(world)));
        float fresnel=pow(1.-abs(norm.z),2.);
        float sheen=stripe(uv.x+.35*uv.y-.62-.52*sin(23.*p+t*.41),.063);
        float light=dot(col,vec3(.3,.56,.14));
        vec3 halfVector=normalize(vec3(.58*sin(p*20.+t*.37),.31,1.));
        float spec=pow(abs(dot(halfVector,norm)),38.);
        col*=.99+.052*norm.y;
        col+=vec3(.53,.8,1.)*(.16*fresnel+.175*spec+.22*sheen*light);
        if(kind==4){
          float sweep=stripe(uv.x+.35*uv.y-.64-.58*sin((p-.917)*14.+t*.55),.033);
          float facets=1.-smoothstep(.3,.42,uv.y)+smoothstep(.69,.85,uv.y);
          col+=vec3(.72,.93,1.)*sweep*facets*smoothstep(.42,.88,light)*.55;
        }
        if(mirror>.0){col*=vec3(.48,.71,.99);alpha*=.34*smoothstep(.68,.99,uv.y);}
      }
      pixel=vec4(col,alpha*shot.w);
    }`;

  // A luminous ribbon passes behind the crown and back in front of the roots.
  // The depth buffer clips the rear arc even while the camera is turning.
  const orbitVertex = `#version 300 es
    precision highp float;
    uniform vec4 lens;
    uniform vec3 anchor;
    out vec2 glow;
    out float depth;
    void main() {
      float a=float(gl_VertexID/2)*.0122718463;
      float side=float(gl_VertexID%2)*2.-1.;
      float p=lens.y,t=lens.z;
      float roll=-.336+.047*sin(.5*t)+2.32*p;
      mat2 rotate=mat2(cos(roll),sin(roll),-sin(roll),cos(roll));
      vec2 radii=vec2(.702,.163+.025*sin(.62*t));
      vec2 unit=vec2(cos(a),sin(a));
      vec2 normal=normalize(unit/radii);
      float size=anchor.z;
      vec2 point=rotate*(radii*unit*size+normal*side*.021);
      vec2 projected=anchor.xy-.5+point*vec2(1./lens.x,1.);
      gl_Position=vec4(projected*vec2(2.,-2.),-.49*unit.y,1.);
      float peak=1.53-.48*t-25.*p;
      glow=vec2(side,sin(.5*(a-peak))*size*55.);
      depth=unit.y;
    }`;
  const orbitColor = shared + `
    in vec2 glow;
    in float depth;
    void main(){
      float d=abs(glow.x);
      float beam=.67*exp(-sq(d*24.))+.16*exp(-sq(d*6.));
      beam*=.62+.31*depth;
      float spark=spot(glow*1.86)*.54+spot(glow*7.)*1.35;
      pixel=vec4(mix(vec3(.47,.72,1.),vec3(.88,.96,1.),exp(-sq(d*16.))),
                 (beam+spark)*(1.-smoothstep(.026,.12,lens.y)));
    }`;
  const moteVertex = `#version 300 es
    precision highp float;
    layout(location=0) in vec4 seed;
    uniform vec4 lens;
    uniform vec2 cursor;
    uniform float density;
    out float alpha, focus, halo;
    void main() {
      float p=lens.y,t=lens.z;
      float z=fract(seed.z-2.6*p+3.);
      float perspective=1./(.23+z);
      vec2 xy=(seed.xy-.5)*vec2(2.36,1.56);
      xy+=vec2(.033*cos(t*.33+seed.w*89.)+.18*sin(12.*p),.024*sin(t*.4+seed.y*45.)+.065*cos(7.*p));
      vec2 q=(xy-.04*cursor)*perspective;
      gl_Position=vec4(q*vec2(2./lens.x,-2.),0.,1.);
      focus=smoothstep(.22,.51,abs(.52-z));
      halo=step(.93,seed.w);
      gl_PointSize=density*perspective*(1.15+1.53*seed.w+halo*6.8+9.*focus);
      alpha=smoothstep(0.,.11,z)*(1.-smoothstep(.76,1.,z))*(.55+.28*sin(seed.x*158.+t*.65));
    }`;
  const moteColor = shared + `
    in float alpha, focus, halo;
    void main(){
      vec2 uv=gl_PointCoord*2.-1.;
      float d=length(uv);
      vec3 tint=mix(vec3(.59,.83,1.),vec3(1.,.72,.38),layers.w+.27*layers.y);
      float body=exp(-5.*d*d);
      float ring=.1+.34*exp(-183.*sq(d-.76))+.72*spot(7.*(uv+vec2(.29,.48)));
      float v=mix(body,ring,halo);
      float opacity=alpha*mix(v,.19*exp(-2.2*d*d),focus)*(1.-smoothstep(.74,1.,d));
      pixel=vec4(tint,opacity);
    }`;

  function compile(gl, vs, fs) {
    const id=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(id,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(id);
    if(!gl.getProgramParameter(id,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(id));
    const u={};
    for(let i=0; i<gl.getProgramParameter(id,gl.ACTIVE_UNIFORMS); i++) {
      const {name}=gl.getActiveUniform(id,i);
      u[name]=gl.getUniformLocation(id,name);
    }
    return {id,u};
  }

  function mesh(gl, array, size, indices) {
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(array),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,size,gl.FLOAT,false,0,0);
    if(indices) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
    }
    return () => {
      gl.bindVertexArray(vao);
      if(indices)gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
      else gl.drawArrays(gl.POINTS,0,array.length/size);
    };
  }

  // A pair of rounded shells follows the enamel and carved glass silhouettes.
  // Distance from the contour determines local thickness, including the split roots.
  function relief(gl, image, isQueen) {
    const n=210, count=n*n, vertices=[], faces=[];
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=n;
    const brush=canvas.getContext('2d');
    brush.drawImage(image,0,0,n,n);
    const rgba=brush.getImageData(0,0,n,n).data;
    const d=new Float32Array(count);
    // Keep an empty boundary for the two distance passes, even with edge noise.
    for(let y=1;y<n-1;y++) for(let x=1;x<n-1;x++) {
      const i=y*n+x;
      if(rgba[4*i+3]>8) d[i]=n;
    }
    for(const step of [1,-1]){
      for(let j=0;j<count;j++){
        const i=step===1 ? j : count-j-1;
        if(!d[i]) continue;
        d[i]=Math.min(d[i],d[i-step]+1,d[i-n*step]+1,
          d[i-(n-1)*step]+Math.SQRT2,d[i-(n+1)*step]+Math.SQRT2);
      }
    }
    for(let pass=0;pass<9;pass++){
      const before=d.slice();
      for(let i=n;i<count-n;i++)d[i]=(before[i]*2+before[i-1]+before[i+1]+before[i-n]+before[i+n])/6;
    }
    // Measure the turned stem and base independently at every height.
    const radii=new Float32Array(n);
    if(isQueen) for(let y=0;y<n;y++) {
      for(let x=0;x<n;x++) if(rgba[(y*n+x)*4+3]>128)
        radii[y]=Math.max(radii[y],Math.abs((x+.5)/n-.5)*2/3);
    }
    for(let i=0;i<count;i++){
      const x=(i%n+.5)/n,y=(Math.floor(i/n)+.5)/n;
      const r=isQueen ? .097 : .292;
      let h=.75*Math.sqrt(Math.max(0,d[i]/n*(2*r-d[i]/n)))*ease(0,6,d[i]);
      if(isQueen && d[i]) {
        const radius=radii[Math.floor(i/n)];
        const body=Math.sqrt(Math.max(0,radius**2-((x-.5)*2/3)**2));
        h=mix(h,.65*body*ease(0,4,d[i]),ease(.19,.31,y));
      }
      vertices.push(x,y,h);
      if(i%n && i>=n && (d[i]+d[i-1]+d[i-n]+d[i-n-1]>0))
        faces.push(i-n-1,i-1,i,i,i-n,i-n-1);
    }
    for(let i=0;i<count*3;i+=3)vertices.push(vertices[i],vertices[i+1],-vertices[i+2]);
    for(let i=faces.length-1;i>=0;i--)faces.push(faces[i]+count);
    return mesh(gl,vertices,3,faces);
  }

  function sheet(gl) {
    const v=[],idx=[], n=32;
    for(let y=0;y<=n;y++)for(let x=0;x<=n;x++){
      const i=v.length/3;
      v.push(x/n,y/n,0);
      if(x&&y)idx.push(i-n-2,i-1,i,i,i-n-1,i-n-2);
    }
    return mesh(gl,v,3,idx);
  }

  function makeTexture(gl,img) {
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  async function renderer(canvas, images) {
    const gl=canvas.getContext('webgl2',{alpha:false, antialias:false,depth:true});
    if(!gl) return null;
    const scene=compile(gl,plane,background), object=compile(gl,surface,material);
    const motes=compile(gl,moteVertex,moteColor);
    const orbit=compile(gl,orbitVertex,orbitColor);
    const rect=mesh(gl,[0,0,0,1,1,0,1,1],2,[0,1,2,2,1,3]);
    const sparks=mesh(gl,Array.from({length:620*4},Math.random),4);
    const backgrounds=['sea','cloth','board'].map(name=>{
      const img=new Image();
      img.src='media/'+name+'.webp';
      return img;
    });
    const files=[...images,...backgrounds];
    await Promise.all(files.map(img=>img.decode()));
    const maps=files.map(img=>makeTexture(gl,img));
    const paper=sheet(gl);
    const shapes=[relief(gl,images[0],false),paper,paper,paper,relief(gl,images[4],true)];
    function bind(unit,id){
      gl.activeTexture(gl.TEXTURE0+unit);
      gl.bindTexture(gl.TEXTURE_2D,maps[id]);
    }
    function render(f) {
      const {p,ratio,mobile,time,pan,tilt,ball,queen}=f;
      const lens=[ratio,p,time,Number(mobile)], layers=[f.water,f.cloth,f.board,f.paper];
      function use(program){
        gl.useProgram(program.id);
        const u=program.u;
        gl.uniform4fv(u.lens,lens);
        gl.uniform2f(u.cursor,pan,tilt);
        gl.uniform4fv(u.layers,layers);
        return u;
      }
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const bg=use(scene);
      ['sea','cloth','board'].forEach((name,i)=>{bind(i,i+5);gl.uniform1i(bg[name],i);});
      gl.uniform3f(bg.contact,ball[0],ball[1]+.5*ball[2],ball[2]);
      gl.uniform3f(bg.pedestal,queen[0],queen[1]+.48*queen[2],queen[2]);
      rect();

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      const obj=use(object);
      function draw(id,key,alpha,reflection=false) {
        if(alpha<.001)return;
        const [x,y,size,yaw,pitch,roll]=key;
        if(id===0||id===4){
          gl.enable(gl.DEPTH_TEST);
          gl.clear(gl.DEPTH_BUFFER_BIT);
        }else gl.disable(gl.DEPTH_TEST);
        bind(0,id);
        gl.uniform1i(obj.kind,id);
        gl.uniform1f(obj.mirror,Number(reflection));
        gl.uniform4f(obj.shot,x,y,size,alpha);
        gl.uniform3f(obj.angle,yaw,pitch,roll);
        shapes[id]();
      }
      if(f.chess){
        const reflection=queen.slice();
        reflection[1]+=queen[2]*.979;
        draw(4,reflection,f.chess,true);
        draw(4,queen,f.chess);
      }
      draw(1,f.ace,f.paper);
      draw(2,f.king,f.paper);
      draw(0,f.tooth,f.enamel);
      if(p<.12){
        const arc=use(orbit);
        gl.uniform3f(arc.anchor,f.tooth[0],f.tooth[1],f.tooth[2]);
        gl.bindVertexArray(null);
        gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,1026);
      }else draw(3,ball,f.pool);
      gl.disable(gl.DEPTH_TEST);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      const dust=use(motes);
      gl.uniform1f(dust.density,canvas.height/915);
      sparks();
    }
    return render;
  }
  return {compose,ease,renderer,clamp,cut};
})();
