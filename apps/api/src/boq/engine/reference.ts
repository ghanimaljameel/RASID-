/**
 * i-BoQ reference structure (paper Fig. 4): four levels —
 *   L1 project → L2 chapter (C) → L3 sub-chapter (Sc) → L4 work description (δ).
 *
 * L1 is the project the BoQ belongs to and L4 are the imported work items, so
 * the structure below defines L2/L3. Chapters C02–C15 follow the chapter list
 * the paper's expert panel used (Fig. 6b/7b); C01 and C16–C19 complete it for
 * the building works Iraqi BoQs contain (preliminaries, safety, waste, testing,
 * external works).
 *
 * `strong` / `weak` keyword lists are the expert-knowledge dimension (I_e):
 * the opinion of experts that a term indicates the node. Strong terms get
 * I_e = 1, weak terms 0.5. They are written in English and Arabic; Spanish
 * equivalents of the paper's own corpus are included for the main chapters.
 */

export interface ReferenceNode {
  code: string;
  name: string;
  nameAr: string;
  strong: string;
  weak?: string;
}

export interface ReferenceChapter extends ReferenceNode {
  subchapters: ReferenceNode[];
}

export const REFERENCE_VERSION = "iboq-ref-1";

export const REFERENCE_STRUCTURE: ReferenceChapter[] = [
  {
    code: "C01",
    name: "Preliminary works & demolition",
    nameAr: "الأعمال التمهيدية والهدم",
    strong: "demolition demolish dismantle dismantling removal preliminaries mobilization mobilisation hoarding hadm هدم ازاله تفكيك تمهيديه demolicion derribo",
    weak: "existing site office temporary",
    subchapters: [
      { code: "C01.01", name: "Site establishment", nameAr: "تهيئة الموقع والمنشآت المؤقتة", strong: "mobilization mobilisation site office temporary hoarding fence fencing signboard caravan welfare كرفان سياج سور مؤقت لوحه مكتب", weak: "establishment facilities" },
      { code: "C01.02", name: "Demolition", nameAr: "الهدم", strong: "demolition demolish break breaking هدم تكسير derribo demolicion", weak: "existing structure wall slab" },
      { code: "C01.03", name: "Dismantling & removal", nameAr: "الفك والإزالة", strong: "dismantle dismantling removal remove strip stripping تفكيك ازاله قلع فك desmontaje", weak: "existing fixtures doors windows" },
    ],
  },
  {
    code: "C02",
    name: "Land conditioning",
    nameAr: "تهيئة الأرض وأعمال الحفر",
    strong: "excavation excavate earthwork earthworks backfill backfilling filling grading levelling leveling compaction compacted scrub clearance clearing trench subgrade embankment soil حفر دفن ردم تسويه حدل تربه خندق اتربه excavacion terraplen relleno desbroce zanja",
    weak: "ground land mechanical means manual site surplus disposal",
    subchapters: [
      { code: "C02.01", name: "Site clearance", nameAr: "تنظيف الموقع وإزالة النباتات", strong: "clearance clearing scrub vegetation topsoil grubbing stripping تنظيف ازاله نباتات desbroce limpieza", weak: "land surface trees roots" },
      { code: "C02.02", name: "General excavation", nameAr: "الحفريات العامة", strong: "excavation excavate dig digging bulk basement cut حفر حفريات excavacion vaciado", weak: "soil depth mechanical" },
      { code: "C02.03", name: "Trenches & pits", nameAr: "حفر الخنادق والحفر", strong: "trench trenches pit pits footing trench خندق خنادق zanja pozo", weak: "excavation foundation pipe" },
      { code: "C02.04", name: "Backfill & compaction", nameAr: "الدفن والحدل", strong: "backfill backfilling fill filling compaction compacted compact embankment subbase sub-base دفن ردم حدل رص relleno compactacion", weak: "layers selected granular proctor sand gravel" },
      { code: "C02.05", name: "Disposal of surplus material", nameAr: "نقل المخلفات والأتربة الزائدة", strong: "disposal cart carting haul hauling surplus spoil نقل الزائده المخلفات transporte", weak: "dump truck tipping" },
    ],
  },
  {
    code: "C03",
    name: "Sanitation & drainage",
    nameAr: "الصرف الصحي ومياه الأمطار",
    strong: "drainage drain sewer sewerage sanitation manhole manholes inspection chamber gully septic soakaway storm مجاري صرف صحي منهول مانهول بالوعه امطار saneamiento arqueta colector alcantarilla",
    weak: "upvc pvc pipe collector",
    subchapters: [
      { code: "C03.01", name: "Underground drainage pipes", nameAr: "أنابيب الصرف الأرضية", strong: "sewer collector underground drainage buried drain سيفون مجاري collector colector saneamiento", weak: "pipe pvc upvc diameter terrain" },
      { code: "C03.02", name: "Manholes & chambers", nameAr: "المنهولات وغرف التفتيش", strong: "manhole manholes chamber chambers inspection منهول مانهول غرفه تفتيش arqueta pozo registro", weak: "cover frame cast iron" },
      { code: "C03.03", name: "Rainwater & gullies", nameAr: "تصريف مياه الأمطار", strong: "rainwater gully gullies downpipe downpipes storm gutter امطار مزراب مزاريب بالوعه bajante canalon sumidero", weak: "roof outlet" },
      { code: "C03.04", name: "Septic tanks & soakaways", nameAr: "خزانات التحليل والسبتتنك", strong: "septic soakaway cesspool sludge سبتتنك تحليل fosa septica", weak: "tank treatment" },
    ],
  },
  {
    code: "C04",
    name: "Foundations",
    nameAr: "الأسس",
    strong: "foundation foundations footing footings pile piles piling raft blinding substructure اسس اساس قواعد ركائز خوازيق حصيره نظافه cimentacion zapata pilote losa hormigon limpieza",
    weak: "concrete reinforced ground beam",
    subchapters: [
      { code: "C04.01", name: "Blinding & lean concrete", nameAr: "خرسانة النظافة", strong: "blinding lean nonstructural screed under foundations نظافه عاديه limpieza", weak: "concrete thick" },
      { code: "C04.02", name: "Footings & raft", nameAr: "القواعد والحصيرة", strong: "footing footings isolated strip raft mat pad قواعد قاعده حصيره منفرده شريطيه zapata losa", weak: "reinforced concrete foundation" },
      { code: "C04.03", name: "Piles", nameAr: "الركائز (الخوازيق)", strong: "pile piles piling bored driven ركائز خوازيق ركيزه pilote", weak: "cap testing load" },
      { code: "C04.04", name: "Ground beams & neck columns", nameAr: "الجسور الأرضية والرقاب", strong: "tie ground beam beams neck stub plinth جسور ارضيه رقاب رقبه viga riostra", weak: "reinforced concrete" },
    ],
  },
  {
    code: "C05",
    name: "Structure",
    nameAr: "الهيكل الإنشائي",
    strong: "structure structural column columns beam beams slab slabs reinforcement rebar formwork shuttering stair staircase steelwork هيكل اعمده عمود جسور سقف بلاطه تسليح حديد قوالب درج estructura pilar viga forjado encofrado armadura acero",
    weak: "concrete reinforced cast situ grade",
    subchapters: [
      { code: "C05.01", name: "Reinforced concrete", nameAr: "الخرسانة المسلحة", strong: "column columns beam beams slab slabs wall shear core stair staircase concrete reinforced اعمده جسور سقف بلاطه خرسانه مسلحه درج hormigon armado pilar forjado", weak: "cast situ grade c30 c25 pump" },
      { code: "C05.02", name: "Reinforcement steel", nameAr: "حديد التسليح", strong: "reinforcement rebar bar bars steel deformed mesh corrugated تسليح حديد شيش قضبان armadura acero corrugado barra malla", weak: "high tensile tonnes kg b500" },
      { code: "C05.03", name: "Formwork", nameAr: "القوالب", strong: "formwork shuttering form forms falsework قوالب قالب طوبار encofrado", weak: "plywood soffit props" },
      { code: "C05.04", name: "Structural steel", nameAr: "الهياكل الحديدية", strong: "structural steelwork steel section ibeam truss trusses portal frame purlin purlins هيكل حديدي مقاطع جمالون estructura metalica perfil cercha", weak: "bolts welded connection" },
    ],
  },
  {
    code: "C06",
    name: "Masonry",
    nameAr: "أعمال البناء",
    strong: "masonry brick bricks brickwork block blocks blockwork wall walls partition stone thermostone بناء طابوق بلوك جدار جدران قواطع حجر ثرمستون fabrica ladrillo bloque tabique muro",
    weak: "mortar cement thick course",
    subchapters: [
      { code: "C06.01", name: "Brickwork", nameAr: "البناء بالطابوق", strong: "brick bricks brickwork clay طابوق اجر ladrillo fabrica", weak: "wall mortar course" },
      { code: "C06.02", name: "Blockwork", nameAr: "البناء بالبلوك", strong: "block blocks blockwork hollow solid concrete aac thermostone بلوك ثرمستون كتل bloque", weak: "wall thick mortar" },
      { code: "C06.03", name: "Partitions", nameAr: "القواطع", strong: "partition partitions drywall gypsum board plasterboard stud قواطع قاطع جبسن بورد tabique pladur", weak: "wall internal" },
      { code: "C06.04", name: "Stone masonry", nameAr: "البناء بالحجر", strong: "stone rubble ashlar حجر حلان مرمر piedra mamposteria sillar", weak: "dressed wall" },
    ],
  },
  {
    code: "C07",
    name: "Roofing",
    nameAr: "أعمال السقوف والأسطح",
    strong: "roof roofing tile tiles sheet sheeting skylight parapet coping سطح سقف السطوح قرميد اسطح cubierta tejado teja",
    weak: "slope ridge eaves",
    subchapters: [
      { code: "C07.01", name: "Flat roofs", nameAr: "الأسطح المستوية", strong: "flat roof screed slope falls tiles terrace سطح ميلان اسطح cubierta plana azotea", weak: "concrete finish" },
      { code: "C07.02", name: "Pitched & sheet roofs", nameAr: "السقوف المائلة والصفائح", strong: "pitched sheet sheeting corrugated sandwich panel tile tiles ridge قرميد صفائح ساندويج بنل cubierta inclinada teja chapa panel sandwich", weak: "purlins roof" },
      { code: "C07.03", name: "Roof accessories", nameAr: "ملحقات السطح", strong: "skylight parapet coping flashing gutter hatch تصريف مظلات مظله لبخ claraboya peto albardilla", weak: "roof" },
    ],
  },
  {
    code: "C08",
    name: "Installations (MEP)",
    nameAr: "الأعمال الميكانيكية والكهربائية",
    strong: "electrical lighting socket switch cable cables wiring conduit plumbing water supply pipe pipes hvac air conditioning duct ductwork fire alarm sprinkler panel board كهرباء كهربائيه انارة اناره سويج بلك كيبل اسلاك ماء صحيه تبريد تكييف حريق instalacion electrica fontaneria climatizacion",
    weak: "point circuit installed tested",
    subchapters: [
      { code: "C08.01", name: "Electrical & lighting", nameAr: "الكهرباء والإنارة", strong: "electrical lighting light luminaire lamp socket switch cable cables wiring conduit circuit breaker distribution board panel earthing كهرباء اناره مصباح سويج بلك كيبل اسلاك قاطع لوحه توزيع تاريض electricidad alumbrado punto luz enchufe interruptor cable", weak: "point pvc copper installed" },
      { code: "C08.02", name: "Plumbing & water supply", nameAr: "الصحيات وتجهيز الماء", strong: "plumbing water supply ppr pipe pipes valve valves tank heater basin sink wc toilet shower mixer tap faucet sanitary ware ماء صحيه انابيب صمام خزان سخان مغسله مرحاض دوش حنفيه fontaneria agua tuberia lavabo inodoro", weak: "hot cold copper polypropylene" },
      { code: "C08.03", name: "HVAC", nameAr: "التكييف والتهوية", strong: "hvac air conditioning conditioner split duct ductwork ventilation exhaust fan chiller fcu ahu diffuser تكييف تبريد سبلت مجاري هواء تهويه مروحه ساحبه climatizacion ventilacion conducto", weak: "unit refrigerant" },
      { code: "C08.04", name: "Fire fighting & alarm", nameAr: "مكافحة وإنذار الحريق", strong: "fire alarm smoke detector sprinkler hose reel extinguisher hydrant حريق انذار كاشف دخان مرشات مطفاه incendio extintor detector rociador", weak: "pump system" },
      { code: "C08.05", name: "Low current & communications", nameAr: "التيار الخفيف والاتصالات", strong: "telephone data network cctv camera intercom tv antenna fibre fiber هاتف شبكه كاميرا انتركم داتا telecomunicaciones datos camara", weak: "cable outlet" },
    ],
  },
  {
    code: "C09",
    name: "Insulation & damp-proofing",
    nameAr: "العزل",
    strong: "insulation insulating waterproofing waterproof dampproofing damp proof membrane bitumen bituminous polystyrene thermal acoustic عزل العزل مائي حراري بتومين رقائق بوليسترين aislamiento impermeabilizacion lamina asfaltica",
    weak: "layer sheet torch applied",
    subchapters: [
      { code: "C09.01", name: "Waterproofing", nameAr: "العزل المائي", strong: "waterproofing waterproof damp proof dampproofing membrane bitumen bituminous torch tanking عزل مائي رطوبه بتومين رولات impermeabilizacion lamina asfaltica", weak: "layers sheet roof basement" },
      { code: "C09.02", name: "Thermal insulation", nameAr: "العزل الحراري", strong: "thermal insulation polystyrene extruded xps eps rock wool glass wool polyurethane foam حراري بوليسترين صوف صخري فوم aislamiento termico poliestireno lana", weak: "board thickness" },
      { code: "C09.03", name: "Acoustic insulation & joints", nameAr: "العزل الصوتي والفواصل", strong: "acoustic sound joint joints expansion sealant صوتي فواصل تمدد مانع تسرب junta dilatacion acustico sellado", weak: "filler" },
    ],
  },
  {
    code: "C10",
    name: "Coatings & finishes",
    nameAr: "أعمال الإنهاءات (اللبخ والتغليف والتبليط)",
    strong: "plaster plastering render rendering floor flooring tiling tile tiles ceramic porcelain marble granite terrazzo skirting cladding false ceiling لبخ بياض تبليط كاشي سيراميك بورسلين مرمر شتايكر سقف ثانوي revestimiento solado alicatado enfoscado yeso marmol pavimento",
    weak: "finish surface adhesive grout",
    subchapters: [
      { code: "C10.01", name: "Plastering & rendering", nameAr: "اللبخ والبياض", strong: "plaster plastering render rendering gypsum cement sand skim لبخ بياض جص اسمنتي طين enfoscado enlucido yeso guarnecido", weak: "wall internal external coats" },
      { code: "C10.02", name: "Floor finishes", nameAr: "تبليط الأرضيات", strong: "floor flooring floors terrazzo marble granite porcelain ceramic tiles travertine screed skirting vinyl epoxy parquet تبليط ارضيات شتايكر مرمر كرانيت بورسلين سيراميك solado pavimento marmol travertino terrazo rodapie", weak: "tile tiles finish" },
      { code: "C10.03", name: "Wall tiling & cladding", nameAr: "تغليف الجدران", strong: "wall tiling cladding glazed tiles alucobond facade stone cladding تغليف كاشي جدران الواجهات alicatado chapado aplacado", weak: "ceramic adhesive" },
      { code: "C10.04", name: "Ceilings", nameAr: "السقوف الثانوية", strong: "ceiling ceilings suspended false gypsum tiles acoustic grid سقف ثانوي ثانويه معلق كبس بورد falso techo", weak: "board" },
    ],
  },
  {
    code: "C11",
    name: "Carpentry & joinery",
    nameAr: "أعمال النجارة",
    strong: "door doors timber wood wooden joinery carpentry cupboard cupboards wardrobe kitchen cabinet frame architrave ابواب باب خشب خشبي نجاره كاونتر دولاب مطبخ carpinteria madera puerta",
    weak: "leaf hinges ironmongery veneer mdf",
    subchapters: [
      { code: "C11.01", name: "Timber doors", nameAr: "الأبواب الخشبية", strong: "door doors leaf frame architrave flush panel solid core ابواب باب خشبي puerta block hoja", weak: "timber wood hinges" },
      { code: "C11.02", name: "Built-in furniture", nameAr: "الأثاث المثبت والمطابخ", strong: "kitchen cabinet cabinets cupboard cupboards wardrobe counter vanity shelving مطبخ كاونتر دولاب خزانه armario cocina mueble", weak: "mdf veneer worktop" },
      { code: "C11.03", name: "Ironmongery", nameAr: "الإكسسوارات والأقفال", strong: "ironmongery hinge hinges lock locks handle handles closer stopper اقفال قفل مقبض مفصلات herraje cerradura manilla", weak: "door" },
    ],
  },
  {
    code: "C12",
    name: "Metalwork & locksmithing",
    nameAr: "الأعمال المعدنية",
    strong: "aluminium aluminum metal steel railing railings balustrade handrail grille grilles gate gates shutter shutters window windows ladder المنيوم معدني حديد محجر شباك شبابيك بوابه كيبنك سياج cerrajeria metalica aluminio barandilla reja ventana",
    weak: "galvanized powder coated welded",
    subchapters: [
      { code: "C12.01", name: "Aluminium windows & doors", nameAr: "الشبابيك والأبواب الألمنيوم", strong: "aluminium aluminum window windows sliding casement curtain wall upvc شبابيك شباك المنيوم ابواب ventana aluminio corredera carpinteria", weak: "frame glazing thermal break" },
      { code: "C12.02", name: "Steel doors, gates & shutters", nameAr: "الأبواب والبوابات الحديدية", strong: "steel door gate gates shutter shutters rolling garage fire door باب حديد بوابه كيبنك سحاب puerta metalica cancela persiana", weak: "galvanized painted" },
      { code: "C12.03", name: "Railings & metal fabrications", nameAr: "المحجرات والأعمال الحديدية", strong: "railing railings balustrade handrail grille grilles ladder canopy محجر محجرات درابزين مشبك سلم barandilla pasamanos reja escalera", weak: "stainless steel welded" },
    ],
  },
  {
    code: "C13",
    name: "Glass & manufactured synthetics",
    nameAr: "الزجاج والمواد المصنعة",
    strong: "glass glazing glazed mirror mirrors polycarbonate acrylic double laminated tempered زجاج مرايا مرآه بولي كاربونيت vidrio acristalamiento espejo policarbonato",
    weak: "sheet clear",
    subchapters: [
      { code: "C13.01", name: "Glazing", nameAr: "الزجاج", strong: "glass glazing double laminated tempered toughened insulated زجاج دبل مقسى vidrio doble acristalamiento laminado templado", weak: "clear thickness" },
      { code: "C13.02", name: "Mirrors & synthetic sheets", nameAr: "المرايا والألواح المصنعة", strong: "mirror mirrors polycarbonate acrylic perspex مرايا مرآه بولي كاربونيت اكريلك espejo policarbonato metacrilato", weak: "sheet" },
    ],
  },
  {
    code: "C14",
    name: "Painting",
    nameAr: "أعمال الصبغ",
    strong: "paint painting painted emulsion enamel varnish primer coat coats epoxy coating صبغ دهان بوية برايمر وجه pintura pintado esmalte barniz imprimacion",
    weak: "walls ceilings surfaces",
    subchapters: [
      { code: "C14.01", name: "Wall & ceiling paint", nameAr: "صبغ الجدران والسقوف", strong: "emulsion plastic paint wall walls ceiling ceilings internal external texture صبغ بلاستك جدران سقوف pintura plastica paramentos", weak: "coats primer" },
      { code: "C14.02", name: "Metal & wood paint", nameAr: "صبغ المعادن والأخشاب", strong: "enamel oil varnish lacquer antirust anticorrosion metal wood دهن زيتي ورنيش مانع صدا esmalte barniz antioxidante", weak: "primer coats steel" },
      { code: "C14.03", name: "Special coatings", nameAr: "الطلاءات الخاصة", strong: "epoxy polyurethane intumescent fire retardant floor coating ايبوكسي طلاء epoxi intumescente", weak: "coating" },
    ],
  },
  {
    code: "C15",
    name: "Equipment",
    nameAr: "المعدات والتجهيزات",
    strong: "equipment elevator elevators lift lifts escalator generator pump pumps solar appliance appliances signage furniture مصعد مصاعد مولده مضخه مضخات طاقه شمسيه معدات equipamiento ascensor grupo electrogeno bomba",
    weak: "supply commissioning unit",
    subchapters: [
      { code: "C15.01", name: "Lifts & escalators", nameAr: "المصاعد والسلالم المتحركة", strong: "lift lifts elevator elevators escalator passenger goods مصعد مصاعد سلم متحرك ascensor montacargas", weak: "persons capacity" },
      { code: "C15.02", name: "Generators, pumps & solar", nameAr: "المولدات والمضخات والطاقة الشمسية", strong: "generator generators diesel pump pumps booster solar photovoltaic pv inverter battery مولده مضخه مضخات شمسيه الواح انفرتر grupo electrogeno bomba solar fotovoltaica", weak: "kva kw" },
      { code: "C15.03", name: "Fixtures & appliances", nameAr: "التجهيزات والأجهزة", strong: "appliance appliances signage sign furniture whiteboard locker lockers equipment اجهزه لوحات اثاث معدات equipamiento senalizacion mobiliario", weak: "supply" },
    ],
  },
  {
    code: "C16",
    name: "Health & safety",
    nameAr: "الصحة والسلامة",
    strong: "safety health ppe helmet helmets harness scaffold scaffolding first aid barrier barriers سلامه خوذ خوذه سقالات اسعاف حواجز seguridad salud andamio",
    weak: "protection signs",
    subchapters: [
      { code: "C16.01", name: "Personal protection", nameAr: "معدات الحماية الشخصية", strong: "ppe helmet helmets harness gloves boots vest goggles خوذ خوذه قفازات احذيه سترات casco arnes guantes", weak: "protection personal" },
      { code: "C16.02", name: "Collective protection", nameAr: "الحماية الجماعية", strong: "scaffold scaffolding guardrail barrier barriers net nets signage first aid سقالات حواجز شبكه اسعاف andamio barandilla red", weak: "protection temporary" },
    ],
  },
  {
    code: "C17",
    name: "Waste management",
    nameAr: "إدارة المخلفات",
    strong: "waste skip skips debris rubble recycling container مخلفات انقاض حاويه تدوير residuos contenedor escombros",
    weak: "disposal site",
    subchapters: [
      { code: "C17.01", name: "Construction waste", nameAr: "مخلفات البناء", strong: "waste debris rubble skip skips container recycling مخلفات انقاض حاويه residuos escombros contenedor", weak: "disposal" },
    ],
  },
  {
    code: "C18",
    name: "Quality control & testing",
    nameAr: "فحوصات الجودة",
    strong: "test testing tests sample samples cube cubes laboratory inspection commissioning فحص فحوصات نماذج مكعبات مختبر ensayo laboratorio control calidad",
    weak: "quality",
    subchapters: [
      { code: "C18.01", name: "Material testing", nameAr: "فحص المواد", strong: "test testing cube cubes sample samples laboratory core slump compressive فحص مكعبات نماذج مختبر ensayo probeta laboratorio", weak: "concrete soil" },
      { code: "C18.02", name: "Systems commissioning", nameAr: "التشغيل التجريبي", strong: "commissioning pressure test testing balancing تشغيل تجريبي ضغط puesta marcha prueba", weak: "system" },
    ],
  },
  {
    code: "C19",
    name: "External works & landscaping",
    nameAr: "الأعمال الخارجية والتشجير",
    strong: "external landscaping landscape paving pavement asphalt kerb kerbs curb interlock planting trees garden irrigation fence road roads parking خارجيه تشجير حدائق مقرنص اسفلت كربستون ارصفه شوارع سياج urbanizacion jardineria pavimento bordillo asfalto",
    weak: "site area",
    subchapters: [
      { code: "C19.01", name: "Paving & roads", nameAr: "الأرصفة والطرق", strong: "paving pavement asphalt kerb kerbs curb interlock interlocking road roads parking sidewalk مقرنص اسفلت كربستون ارصفه رصيف شوارع مواقف acera bordillo asfalto adoquin", weak: "base course" },
      { code: "C19.02", name: "Landscaping & irrigation", nameAr: "التشجير والري", strong: "landscaping planting plants trees shrubs grass lawn garden irrigation sprinklers drip تشجير اشجار ثيل حدائق ري تنقيط jardineria riego cesped arbol", weak: "soil" },
      { code: "C19.03", name: "Boundary walls & fences", nameAr: "الأسيجة الخارجية", strong: "boundary fence fencing wall gate سياج سور خارجي vallado cerramiento", weak: "external" },
    ],
  },
];

export interface FlatNode {
  code: string;
  name: string;
  nameAr: string;
  level: 2 | 3;
  chapterCode: string;
}

export function flattenReference(ref: ReferenceChapter[] = REFERENCE_STRUCTURE): FlatNode[] {
  const out: FlatNode[] = [];
  for (const c of ref) {
    out.push({ code: c.code, name: c.name, nameAr: c.nameAr, level: 2, chapterCode: c.code });
    for (const s of c.subchapters) {
      out.push({ code: s.code, name: s.name, nameAr: s.nameAr, level: 3, chapterCode: c.code });
    }
  }
  return out;
}

export function isValidPlacement(
  chapterCode: string,
  subchapterCode: string,
  ref: ReferenceChapter[] = REFERENCE_STRUCTURE,
): boolean {
  const c = ref.find((x) => x.code === chapterCode);
  return !!c && c.subchapters.some((s) => s.code === subchapterCode);
}
