// Framed stories: a native, editable Cavalry film system studied from Seven Mills.
// Run applyFramedStories(DATA, BRAND, {assetDir, comp, typeface}).
// Every scene is a named group. Media are Image Shaders (stills OR video), copy is
// live text, rounding is native rectangle geometry, and entrances are editable keys.
// Creates a new composition unless opts.comp identifies one made for this template.
function applyFramedStories(data, brand, opts) {
  opts = opts || {};
  var made = [], mediaSlots = [], textSlots = [], sceneGroups = [], assetCache = {}, transitions = [];
  var comp = opts.comp || api.createComp(data.title || "Framed stories");
  api.setActiveComp(comp);
  api.rename(comp,data.title || "Framed stories");
  var W = 1080, H = 1920, END = data.frames - 1, sceneOrigin = 0;
  api.set(comp, {resolution:[W,H], fps:data.fps, startFrame:0, endFrame:END,
    playbackStart:0, playbackEnd:END, backgroundColor:brand.palette[data.colours.background]});
  function create(type, name) { api.select([]);var id=api.create(type,"FS — "+name); made.push(id); if(api.getParent(id))api.unParent(id); return id; }
  function span(id, first, last) {
    api.setOutFrame(id,Math.max(last,api.getOutFrame(id),first+1));
    api.setInFrame(id,first);api.setOutFrame(id,last);
  }
  function parent(id, root) { api.parent(id, root); return id; }
  function keys(id, attr, points, ease) {
    if(points[0][0]>sceneOrigin) {var initial={};initial[attr]=points[0][1];api.keyframe(id,0,initial);}
    points.forEach(function(p) {var d={};d[attr]=p[1];api.keyframe(id,p[0]-sceneOrigin,d);});
    points.slice(0,-1).forEach(function(p,i) {
      api.magicEasing(id,attr,p[0]-sceneOrigin,points[i+1][1]===p[1]?"None":(ease||"VerySlowOut"));
    });
  }
  var palette=api.getScenePalette(), swatches={};
  Object.keys(data.colours).forEach(function(role) {
    var name=data.colours[role];
    if(!brand.palette[name]) throw new Error("Unknown brand colour: "+name);
    swatches[role]=opts.swatches?opts.swatches[role]:api.addSceneSwatch(brand.palette[name],"Framed stories / "+role);
    api.addToControlCentre(palette,"array."+swatches[role]);
  });
  var typeface=opts.typeface || create("typeface","Display typeface");
  api.set(typeface,{"font.font":data.font || "Herbik","font.style":"Regular"});
  api.addToControlCentre(typeface,"font");
  function colour(id, role) {api.connect(palette,"array."+swatches[role],id,"material.materialColor");}
  function rect(name, box, role, root, rounding) {
    api.select([]);
    var id=api.primitive("rectangle","FS — "+name); made.push(id);
    api.set(id,{"generator.dimensions":[box.w,box.h],position:[box.x,box.y],
      "generator.radiusMode":1,"generator.radiusTop":rounding?[rounding[0],rounding[1]]:[0,0],
      "generator.radiusBottom":rounding?[rounding[2],rounding[3]]:[0,0]});
    if(root)parent(id,root);if(role)colour(id,role);return id;
  }
  function photo(name, file, box, root, start, end, rounding) {
    var shape=rect(name,box,null,root,rounding);
    api.set(shape,{"material.materialColor":"#ffffff"});
    var shader=create("imageShader",name+" / replace photo or footage");
    var asset=assetCache[file];
    if(!asset) {
      var path=opts.assetDir+"/"+file;
      if(!api.filePathExists(path))throw new Error("Missing media: "+path);
      asset=api.loadAsset(path,false);assetCache[file]=asset;made.push(asset);
    }
    api.connect(asset,"id",shader,"image");
    api.connect(comp,"time",shader,"time",true);
    api.connect(comp,"fps",shader,"fps",true);
    api.set(shader,{scaleMode:4,filterQuality:2,looping:true});
    api.connect(shader,"id",shape,"material.colorShaders");
    api.addToControlCentre(shader,"image");
    api.addToControlCentre(shader,"offset");
    keys(shader,"scale.x",[[start,1.025],[end,1.065]],"SlowInSlowOut");
    keys(shader,"scale.y",[[start,1.025],[end,1.065]],"SlowInSlowOut");
    // Replacement video/sequence starts at this scene's first frame.
    api.setAttributeExpression(shader,"time","-"+start);
    mediaSlots.push({name:name,shape:shape,shader:shader,asset:asset,file:file,start:start,end:end});
    return shape;
  }
  function tint(box,root,opacity,rounding) {
    var id=rect("Photo tint",box,"background",root,rounding);
    api.set(id,{opacity:opacity}); return id;
  }
  function copy(name,text,box,root,start,end,size,mode,centre,role) {
    if(!text)return null;
    start=Math.min(start,end-10);
    var reveal=Math.max(3,Math.min(data.revealFrames,Math.floor((end-start)*0.55)));
    var exit=Math.max(2,Math.min(data.exitFrames,Math.floor((end-start)*0.25)));
    var id=create("textShape",name+" / edit copy");parent(id,root);
    api.setFrame(start);
    var measured=Math.max.apply(null,text.split("\n").map(function(line){return cavalry.measureText(line,data.font||"Herbik","Regular",size).width;}));
    if(measured>box.w)size=size*box.w/measured;
    api.set(id,{autoName:false,text:text,fontSize:size,autoWidth:true,autoHeight:true,
      textBoxSize:[1,1],horizontalAlignment:centre?1:0,verticalAlignment:0,lineSpacing:-size*0.12});
    api.connect(typeface,"id",id,"typeface");colour(id,role || "text");
    var bbox=api.getBoundingBox(id,false);
    if(bbox.width>box.w) {size=size*box.w/bbox.width;api.set(id,{fontSize:size,lineSpacing:-size*0.12});bbox=api.getBoundingBox(id,false);}
    if(box.h && bbox.height>box.h) {size=size*box.h/bbox.height;api.set(id,{fontSize:size,lineSpacing:-size*0.12});bbox=api.getBoundingBox(id,false);}
    // Pin actual visible glyphs to the requested top edge, avoiding text-box padding.
    api.set(id,{position:[centre?box.x-bbox.centre.x:box.x-bbox.left,box.middle?box.y-bbox.centre.y:box.y-bbox.top]});
    var animate=create("autoAnimate",name+" / line reveal");
    api.getKeyframeTimes(animate,"progress").forEach(function(f){api.deleteKeyframe(animate,"progress",f);});
    api.set(animate,{progress:0});
    var lines=text.split("\n").length;
    api.set(animate,{positionMode:2,angleDistance:mode==="rise"?[90,60]:[0,-125],
      scaleMode:0,rotationMode:0,opacityMode:1,useLevels:true,levelMode:1,
      timingMode:0,reverseTimeOffset:false,timeOffset:-Math.max(1,(lines-1)*4)});
    api.connect(animate,"id",id,"deformers");
    keys(animate,"progress",[[start,0],[start+reveal,100],
      [Math.max(start+reveal+1,end-exit),100],[end,0]]);
    if(mode!=="rise") {
      var blur=create("sceneGroup::directionalBlurFilter",name+" / horizontal smear");
      api.set(blur,{amount:0,angle:0});api.connect(blur,"id",id,"filters");
      keys(blur,"amount",[[start,34],[start+reveal,0],
        [Math.max(start+reveal+1,end-exit),0],[end,34]]);
    }
    api.addToControlCentre(id,"text");api.addToControlCentre(id,"fontSize");
    textSlots.push({name:name,id:id,animator:animate,start:start,end:end,text:text,box:box,centre:!!centre});
    return id;
  }
  var full={x:0,y:0,w:W,h:H};
  function curtain(root, f, direction) {
    // Three deliberately different structural panels: outer rim, accent, front leaf.
    // Each has its own dimensions, corner geometry and stagger, as in the reference.
    var rear=rect("Wipe / outer rim",{x:0,y:0,w:1140,h:2100},"paper",root,[0,280,0,0]);
    var accent=rect("Wipe / accent leaf",{x:0,y:0,w:1010,h:2020},"accent",root,[0,300,0,0]);
    var front=rect("Wipe / front leaf",{x:0,y:0,w:1080,h:1980},"background",root,[0,270,0,0]);
    [rear,accent,front].forEach(function(id,i){
      if(direction==="up")keys(id,"position.y",[[f+i*2,-2100],[f+10+i*2,0],[f+17+i*2,0],[f+24,2180]],"VerySlowInVerySlowOut");
      else keys(id,"position.x",[[f+i*2,-1200],[f+9+i*2,0],[f+15+i*2,0],[f+24,1220]],"VerySlowInVerySlowOut");});
  }
  try {
    data.scenes.forEach(function(s,i) {
      var root=create("group",("0"+(i+1)).slice(-2)+" / "+s.name);sceneGroups.push(root);
      span(root,s.start,s.end);
      sceneOrigin=0;
      api.set(root,{notes:"Reference frames "+s.start+"–"+s.end+". "+s.mode+" layout. Replace media in its Image Shader; edit the live text. Timing is in native keyframes."});
      var textStart=s.start+(s.delay===undefined?8:s.delay),textEnd=s.end;
      if(s.mode==="intro" || s.mode==="end") {
        rect("Brand field",full,"background",root);
        var isEnd=s.mode==="end";
        copy(s.name,isEnd?"Sorted by Us":s.text,{x:0,y:isEnd?120:230,w:880},root,textStart,textEnd,isEnd?150:210,"slide",true);
        if(isEnd) {
          copy("End card / tagline","Your person on the ground",{x:0,y:-130,w:850},root,s.start+18,s.end,72,"rise",true);
          copy("End card / website",data.website,{x:0,y:-350,w:850},root,s.start+22,s.end,60,"rise",true);
        }
      } else if(s.mode==="panel") {
        rect("Paper field",full,"paper",root);
        var panel=rect("Asymmetric title panel",{x:-14,y:-15,w:1020,h:1800},"background",root,[0,260,0,0]);
        keys(panel,"position.x",[[s.start,-1120],[s.start+18,-14]]);
        copy(s.name,s.text,{x:-400,y:200,w:820},root,s.start+18,s.end,184,"slide",false);
      } else if(s.mode==="split") {
        rect("Split background",full,"background",root);
        var top=photo("Upper / "+s.name,s.image,{x:0,y:500,w:W,h:920},root,s.start,s.end);
        keys(top,"position.y",[[s.start,0],[s.start+18,500]]);
        photo("Lower / "+s.name,s.image2,{x:-285,y:-460,w:510,h:1000},root,s.start,s.end);
        var side=rect("Rounded side panel",{x:255,y:-460,w:570,h:1000},"background",root,[230,0,0,0]);
        keys(side,"position.x",[[s.start,850],[s.start+20,255]]);
        copy(s.name,s.text,{x:12,y:-230,w:480},root,s.start+24,Math.min(s.end,s.start+92),122,"rise",false);
        copy(s.name+" / second statement",s.text2,{x:12,y:-230,w:480},root,s.start+102,s.end,122,"rise",false);
      } else if(s.mode==="inset") {
        rect("Framed field",full,"background",root);
        var inset={x:-35,y:-20,w:1010,h:1770};
        var image=photo(s.name,s.image,inset,root,s.start,s.end,[0,230,0,0]);
        tint(inset,root,data.photoTint,[0,230,0,0]);
        keys(image,"generator.dimensions.x",[[s.start,1080],[s.start+18,1010]]);
        copy(s.name,s.text,{x:-435,y:200,w:860},root,textStart,textEnd,168,"rise",false);
      } else {
        var p=photo(s.name,s.image,full,root,s.start,s.end);
        tint(full,root,s.tint===undefined?data.photoTint:s.tint);
        if(s.mode==="arch") {
          api.set(p,{"generator.radiusMode":1});
          keys(p,"generator.dimensions.x",[[s.start,12],[s.start+20,1080]]);
          keys(p,"generator.radiusTop.x",[[s.start,500],[s.start+20,0]]);
          keys(p,"generator.radiusTop.y",[[s.start,500],[s.start+20,0]]);
        }
        if(s.mode==="badge" || s.mode==="tag") {
          var badgeY=s.mode==="tag"?610:-440;
          var badgeBox={x:0,y:badgeY,w:850,h:s.mode==="tag"?300:340};
          var edge=rect("Badge / accent edge",{x:16,y:badgeY,w:850,h:badgeBox.h},"accent",root,[0,110,110,0]);
          var badge=rect("Badge / rounded leaf",badgeBox,"background",root,[0,110,110,0]);
          keys(edge,"scale.x",[[s.start,0.01],[s.start+12,1.04],[s.start+20,1]]);
          keys(badge,"scale.x",[[s.start+3,0.01],[s.start+16,1]]);
          copy(s.name,s.text,{x:0,y:badgeY,w:720,h:badgeBox.h-64,middle:true},root,s.start+20,s.end,96,"rise",true);
        } else if(s.mode==="brand-photo") {
          copy(s.name+" / welcome",s.text,{x:0,y:220,w:900},root,s.start+8,s.start+46,152,"slide",true);
          copy(s.name+" / brand",data.brandName,{x:0,y:330,w:850},root,s.start+50,s.end,210,"slide",true);
        } else if(s.text) {
          copy(s.name,s.text,{x:s.align==="centre"?0:-430,y:s.y===undefined?-30:s.y,w:860},root,textStart,textEnd,s.size||164,"slide",s.align==="centre");
        }
      }
      if(s.wipe)transitions.push({frame:s.end-12,direction:s.wipe,name:s.name});
    });
    transitions.forEach(function(t) {
      var root=create("group","Transition / "+t.name);
      span(root,t.frame,Math.min(END,t.frame+24));sceneOrigin=0;curtain(root,t.frame,t.direction);
    });
    api.setFrame(270);
    var manifest={comp:comp,created:made,sceneGroups:sceneGroups,media:mediaSlots,text:textSlots,
      typeface:typeface,palette:palette,swatches:swatches,frames:data.frames,fps:data.fps};
    api.set(comp,{availableAsReference:true});
    if(opts.render) {
      var rq=api.addRenderQueueItem(comp);
      api.setGenerator(rq,"generator","renderMP4");
      api.set(rq,{filePath:opts.render.dir,fileName:opts.render.name || "Framed-Stories",
        resolutionScale:100,frameRangeMode:0,"generator.exportAudio":false,
        canvaUpload:false,upload:false});
      api.render(rq);manifest.rendered=opts.render.dir+"/"+(opts.render.name || "Framed-Stories")+".mp4";
    }
    if(opts.manifestPath)api.writeToFile(opts.manifestPath,JSON.stringify(manifest,null,2),true);
    console.log(JSON.stringify(manifest));return manifest;
  } catch(error) {
    console.log(JSON.stringify({comp:comp,created:made,error:String(error)}));throw error;
  }
}
