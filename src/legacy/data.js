const VARIANTS=['Обычный','Мега','Гигант','Титан','Искра','Искра Мега','Искра Гигант','Искра Титан'];
const MULT=[1,4,8,12,1.5,6,12,18], CHANCES=[88,7,2.5,1,1,.35,.12,.03];
const WORLDS=[{name:'JoJo',location:'Морио',anime:'JoJo',icon:'◆',groups:[]},{name:'Naruto',location:'Коноха',anime:'Naruto',icon:'✦',groups:[['Академия',['naruto'],.6],['Команда 7',['sasuke','sakura'],.75],['Лес',['kakashi','shika','lee'],.85],['Песчаный двор',['gaara','hinata'],1],['Перевал',['itachi','jiraiya','naruto','sasuke'],1]]},{name:'Dragon Ball',location:'Намек',anime:'Dragon Ball',icon:'●',groups:[['Остров',['goku'],.65],['Побережье',['vegeta','piccolo'],.8],['Деревня',['gohan','krillin','trunks'],.9],['Корабль',['frieza','a18'],1],['Равнина',['cell','buu','goku','vegeta'],1]]}];
// id, name, attack, HP, cooldown, skill type, skill name, color, hair, description
const ROWS=[
['josuke','Джоске',6,32,2,'heal','Crazy Diamond','#3f447e','#23223e','Лечит другого союзника на 30%; в одиночку дополнительный удар 50%.'],['okuyasu','Окуясу',9,24,3,'pierce','The Hand','#465578','#202735','Дополнительный удар 130%, игнорирует щит.'],['koichi','Коичи',5,30,2,'stun','Echoes ACT 3','#489a76','#d1dce0','Противник пропускает следующее действие.'],['jotaro','Джотаро',8,34,3,'ora','Star Platinum','#252c50','#202237','Три удара по 45% и пропуск действия цели.'],['rohan','Рохан',6,28,3,'silence','Heaven’s Door','#dee1ce','#437f66','Запрещает цели использовать навык на один ход.'],['kira','Кира',10,35,2,'bomb','Killer Queen','#d494c1','#e6cb77','Бомба при следующем действии цели: 120% и 30% остальным.'],['joseph','Джозеф',5,38,2,'shield','Hermit Purple','#8c7557','#c8c8d1','Щит 25% HP наиболее раненому союзнику.'],['yukako','Юкако',7,30,3,'bind','Love Deluxe','#a06c92','#252035','Два удара по 60%, одна цель пропускает ход.'],['shigechi','Шигэчи',5,26,1,'harvest','Harvest','#c8a644','#a8804c','Два дополнительных удара по 20%.'],['mik','Микитака',6,33,3,'adapt','Earth Wind and Fire','#a9b5b9','#dce9b8','Первый удар снижен на 70%; щит 15% себе.'],['reimi','Рэйми',4,28,2,'teamheal','Ghost Girl','#f0a3bd','#ac7b57','Лечит команду на 10%; при смерти оставляет щит.'],['dio','DIO',12,42,3,'world','The World','#e2b63f','#f4d369','Три удара по 40% и пропуск хода цели.'],
['giorno','Джорно',8,35,2,'life','Gold Experience','#c96ca7','#eac35c','Лечение 15% и дополнительный удар 70%.'],['ger','Джорно GER',16,65,3,'cancel','Requiem','#db8fbe','#f5cd55','Защищает от одного негативного эффекта.'],['pucci','Пуччи',9,38,3,'silence','Whitesnake','#37435d','#dadada','Подавление навыка цели.'],['cmoon','Пуччи C-Moon',13,48,3,'bind','C-Moon','#718d67','#e0e0e0','Удар по двум и контроль.'],['mih','Пуччи MIH',18,58,3,'extra','Made in Heaven','#efeeee','#dfd8cc','Дополнительная обычная атака.'],['heaven','DIO Over Heaven',20,70,2,'world','Reality Overwrite','#e7e5df','#e3c36c','Серия ударов и остановка действия.'],['valentine','Валентайн',17,72,3,'shield','Love Train','#dba8c7','#f2d48a','Щит наиболее раненому союзнику.'],['kars','Карс',13,68,2,'regen','Ultimate Life Form','#7651a5','#54377b','Восстанавливает 25% собственного HP.'],['diavolo','Дьяволо',15,43,3,'evade','King Crimson','#c981a5','#d979b9','Щит себе и мощный дополнительный удар.'],
['naruto','Наруто',7,35,2,'harvest','Теневые клоны','#ec9340','#f0d052','Два дополнительных удара.'],['sasuke','Саске',9,30,3,'ora','Чидори','#565d9d','#242c44','Серия ударов и контроль.'],['sakura','Сакура',5,38,2,'heal','Медицинское ниндзюцу','#d86377','#f1a4bb','Лечение союзника.'],['kakashi','Какаши',10,36,3,'pierce','Райкири','#527b65','#dce1e3','Пробивающий удар.'],['shika','Шикамару',6,32,2,'stun','Теневой захват','#708854','#282b30','Пропуск хода цели.'],['lee','Рок Ли',10,31,2,'harvest','Лотос','#57964e','#21262b','Серия ударов.'],['gaara','Гаара',7,50,2,'shield','Песочный щит','#a25d52','#b74f40','Защита союзника.'],['hinata','Хината',8,34,3,'pierce','Мягкий кулак','#b5a7c7','#29304d','Пробивающий удар.'],['itachi','Итачи',12,38,3,'silence','Цукуёми','#29283d','#292b36','Подавляет навык.'],['jiraiya','Джирайя',10,46,3,'aoe','Расенган','#bd6e59','#e7e3de','Массовый удар.'],
['goku','Гоку',11,46,3,'pierce','Камехамеха','#f28b34','#23232a','Пробивающий удар.'],['vegeta','Вегета',12,41,3,'extra','Final Flash','#4266bb','#23232d','Дополнительная атака.'],['piccolo','Пикколо',10,52,3,'pierce','Special Beam Cannon','#7956ad','#75a95b','Пробивание щита.'],['gohan','Гохан',10,44,2,'rage','Скрытая сила','#7654a3','#26242d','Усиленный удар при низком HP.'],['krillin','Криллин',8,35,2,'pierce','Destructo Disc','#f0a047','#deb48b','Пробивающий диск.'],['trunks','Транкс',12,39,3,'harvest','Меч','#6276a5','#bcb0df','Серия ударов.'],['frieza','Фриза',13,43,3,'aoe','Death Ball','#d5d9ec','#9163bd','Массовая атака.'],['a18','Андроид 18',10,50,2,'shield','Барьер','#6c93bb','#f2d27e','Щит союзнику.'],['cell','Селл',12,58,2,'regen','Регенерация','#61934e','#426f41','Лечение себя.'],['buu','Буу',11,65,2,'regen','Регенерация','#e9d7c3','#e69bb6','Лечение себя и одно возрождение.']];
const DATA=Object.fromEntries(ROWS.map((r,i)=>{let [id,name,atk,hp,period,type,skill,color,hair,desc]=r,w=i<21?0:i<31?1:2;return [id,{id,name,atk:Math.floor(atk*1.65**w),hp:Math.floor(hp*1.65**w),period,type,skill,color,hair,desc,w,main:i<12||i>=21}]}));
const START=['josuke','okuyasu','koichi','jotaro'];const EVOS={giorno:['ger',30,1200],pucci:['cmoon',25,1000],cmoon:['mih',25,1000],dio:['heaven',30,2500]};const SHOP={mih:5000,valentine:8000,heaven:12000,ger:6500,giorno:150,pucci:150,kars:200,diavolo:200};

// Archive status controls gameplay availability without changing saved character IDs.
const ACTIVE_JOJO=new Set(['josuke','okuyasu','koichi','jotaro','kira','dio']);
const activeFighter=id=>Boolean(DATA[id]&&(DATA[id].w!==0||ACTIVE_JOJO.has(id)));
const activeEvolution=id=>activeFighter(id)&&activeFighter(EVOS[id]?.[0])?EVOS[id]:null;

// Stable group ID for Stardust combat and presentation.
const STARDUST_PREVIEW=['kakyoin','polnareff','avdol','holhorse'];
for(const [id,name,atk,hp,period,type,color] of [
 ['kakyoin','Какёин',7,32,3,'harvest','#48936a'],
 ['polnareff','Польнарефф',8,33,3,'rush','#b4cadd'],
 ['avdol','Абдул',8,36,3,'bomb','#dc7356'],
 ['holhorse','Хол Хорс',9,28,3,'pierce','#d7af58'],
]){
 ACTIVE_JOJO.add(id);
 DATA[id]={id,name,atk,hp,period,type,color,hair:'#27272f',skill:'',desc:'',w:0,main:true};
}

// Laboratory-only forms. Keep archived Joseph / Ultimate Kars and their saves intact.
const PILLARS_PREVIEW=['vanilla_ice','stroheim','kars_base','joseph_young'];
for(const [id,name,atk,hp,type,color,power,part] of [
 ['vanilla_ice','Ванилла Айс',8,32,'pierce','#ba85da','Cream',3],
 ['stroheim','Штрохайм',7,37,'rush','#95c9a1','Кибернетика',2],
 ['kars_base','Карс',9,34,'rush','#de97bf','Световые клинки',2],
 ['joseph_young','Джозеф · юный',8,33,'bind','#edcc65','Хамон',2]
]){
 DATA[id]={id,name,atk,hp,period:3,type,color,hair:'#27272f',skill:'',desc:'',w:0,main:false,power,part};
}

// Preserve legacy group slots for prepared battles. Rewards travel with the encounter.
const JOJO_STAGES=[
 [['josuke'],.55,'morioh.home',4,'Морио','Двор Джоске','Знакомство с Crazy Diamond.','morioh',1,45],
 [['okuyasu','koichi'],.65,'morioh.school',4,'Морио','Школьный двор','Выдержите контроль Echoes и удар The Hand.','morioh',2],
 [['jotaro'],.85,'japan.student',3,'Япония','Улицы Токио','Начало пути Джотаро.','morioh',3],
 [['josuke','okuyasu','koichi'],.9,'morioh.park',4,'Морио','Городской парк','Бой против друзей из Морио.','parkAnime',4],
 [['kira'],1,'morioh.alley',4,'Морио','Призрачный переулок','Найдите Киру до взрыва Killer Queen.','morioh',5],
 [['dio','kira','jotaro'],1,'extra.mansion',0,'Египет','Особняк DIO','Особая встреча разных поколений.','mansion',5],
 [['jotaro','okuyasu'],1,'extra.rome',0,'Италия','Рим · испытание','Смешанная пара из двух частей.','ruins',5],
 [['dio','koichi'],1.15,'extra.florida',0,'США','Флорида · побережье','Выдержите остановку времени и контроль.','coast',5],
 [['dio','kira','jotaro','josuke'],1.1,'extra.finale',0,'Египет','Финальная схватка','Сборный бой четырёх противников.','mansion',5],
 [['kakyoin','holhorse'],1,'cairo.ambush',3,'Египет','Каир · засада','Ловушки Какёина и точность Emperor.','cairo',5],
 [['polnareff','avdol'],1,'cairo.gate',3,'Египет','У ворот особняка','Последний рубеж перед особняком.','cairo',5]
].map(([enemies,scale,id,part,region,location,description,arena,reward,chance=35])=>{
 const group=[location,enemies,scale];
 WORLDS[0].groups.push(group);
 const stage={id,part,region,location,description,arena,reward,chance,enemies:group[1],drops:group[1],requiresWorld:0};
 Object.assign(group,stage);
 return stage;
});
for(const [w,prefix,names] of [[1,'konoha',['academy','seven','forest','court','pass']],[2,'namek',['island','coast','village','ship','plain']]]){
 WORLDS[w].groups.forEach((g,i)=>Object.assign(g,{id:prefix+'.'+names[i],reward:[1,2,3,4,5][i],chance:i===0?45:35}));
}
