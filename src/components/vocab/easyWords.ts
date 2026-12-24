/**
 * 기출단어에서 빼는 쉬운 단어 — 중학교 수준(know, gift 정도).
 * 쉬워 보여도 시험에서 다른 뜻으로 자주 나오거나 토플에 도움이 되는 단어(address 다루다, fair 박람회, novel, figure, remain …)는 일부러 넣지 않았다.
 * 뺄 단어를 더하거나 되살리려면 이 목록만 고치면 된다. 복수형 · -ed · -ing 는 저절로 함께 빠진다.
 */
const WORDS = `
a about above across actor actually advice after afternoon afterward again age ago agree air airline airplane airport alarm all almost alone along
already also always am amazing among an and angry animal anniversary announce another answer answers any anyone anything anyway apple are area argue
arm army around arrive art artist as ask asked at aunt autumn away awesome baby back bad bag bakery balanced ball band bank baseball basketball bath
be beach beat beautiful because become bed bedroom bee been before begin beginning behind being belief believe below best better between bicycle big
bike bill bird birthday bite black blackboard blanket blood blue boat body book bookstore bored boring borrow boss both bottle bottom bowl box boy
brave bread break breakfast bridge bright bring broken brother brown brush build building burn bus businessman busy but buy by cafeteria cake
calculator calendar call camera camp campus can cancel candy cannot car card career careful carefully carry cash cat catch caught cause ceiling
celebrate center century chair chance change chapter chat cheap check cheese chicken child children choice choose church circle city class classical
classmate classroom clean clear climb clock close cloth clothes cloud cloudy club coat coffee cold collect college color come comfortable comic
company complete computer concert continue control conversation cook cookie cool copy corner correct cost costs couch could count country couple
cousin create crowded cry cup customer cut cute daily dance dancing danger dangerous dark darkness date daughter day daylight dead dear death decide
decision deep delicious describe desk destroy dialogue dictionary did die diet difference different difficult dinner direction dirty disappear
discover discuss disease dish do doctor does dog dollar door dorm double down download downtown drama dream dress drink drive driver drop dry during
duty each ear earlier earliest early earring earth earthquake easier easily east eastern easy eat eating education egg eight either elementary
elevator else email empty end energy engine enjoy enough enter environment especially even evening event ever every everybody everyday everyone
everything everywhere exactly exam example excellent except excited excitement exciting excuse exercise expect expensive experience experienced
explain eye face fact facts fail failure fall family famous fantastic far farm farmer farmers fashion fast fat father favorite feel feeling festival
fever few fewer field fight fill film final finally find finger finish fire first fish fit five fix flag flat flight floor flower fly folk follow food
foot football for foreign forest forget fork forward four free fresh freshman friend friendly friendship from front fruit full fun funny furniture
future game garden gardening gate gather get giant gift girl give glad glass glove go goal god gold golden good goodbye government grade graduate
grandfather grandmother grass gray great green greet ground group groups grow guess guest guide guitar gun gym had hair half hall hallway hand
handsome hang happen happy hard has hat hate have having he head headache headphone health healthy hear heart heat heavy height hello help helpful hen
her here hero hide high hiking hill him his hit hobby hold holds hole holiday home homemade homework honest hope horse hospital hot hotel hour house
how however huge human hundred hungry hunt hunter hurry hurt husband i ice idea ideas if ill imagine important improve in including indoors
information inside instead instrument interest interested interesting international internet into introduce invention invitation invite invited is
island it item its job join joke juice jump just keep kept key kick kid kill kind kindly kinds king kitchen knife know lab label lake lamp land
language laptop large last late later latest laugh lazy lead leader leaf learn leather leave left leg less lesson let letter library lie life lift
light like likely line link lion lip list listen little live living local lock long look lose lost lot lots loud love low luck lucky lunch machine
magazine mail main make maker man manager many map market marry match math may me meal mean meaning meat medicine meet meeting member memory menu
message messy metal middle might milk million mind minute minutes mirror miss mission mistake mix modern moment money monkey month moon more morning
most mother mountain mouse mouth move movement movie movies much mud museum music musical musician musicians must my name nation national natural
nature near nearest nearly neck need negative neighbor neighborhood nervous never new news newspaper next nice night nine no nobody noise noisy north
nose not note notebook notes nothing notice now nurse ocean of off office officer often oil old on once one online only onto open opinion or orange
order ordinary other our out outside over own pack page pain paint painting pair palace pants paper paragraph parent park parking part partner party
pass past pasta pay peace pen pencil people pepper perfect perfectly performer perfume perhaps person pet phone photo photograph photography piano
pick picked picnic picture piece pig pillow pilot pink pizza place plan plane planet plant plate play player playground please pleasure pocket poem
point police polite pool poor popular position possible post poster power practice prefer prepare present presentation president pretty previous price
print private prize probably problem product professor program project promise protect proud provide public pull purple push put quality queen
question quick quickly quiet quit quite quiz race radio rain rainfall rainy reach read reading ready real really reason receive recent recently recipe
record red reduce refrigerator relax remember repair repeat reply report research rest restaurant restroom result return rice rich ride right ring
river road robot rock role roll roof room roommate rose round rule run sad safe safely safety salad sale salt same sand sandwich save say scared scene
schedule school schoolwork science scientist score screen sea search season seat second secret see self sell send sentence serve service set seven
several shake shall shame shape share she sheep sheet shelf shelves shine ship shirt shoe shop shopper shopping short shot should shoulder shout show
shower shut shy sick side sight sign silent silly silver similar simple simpler simply since sing singer single sister sit situation six size skill
skin skirt sky sleep sleepy slow slowly small smart smartphone smell smile smoke smooth snack snake snow snowy so soap soccer social sock soft sold
soldier solve some somebody someone something sometimes somewhere son song soon sorry sound soup sour south space speak speaker special speech speed
spend spicy spoon sport spring square staff stage stair stamp stand star start station stay steal steel step stick stomach stone stop store storm
story straight strange street stress strong student study stupid style subway success successful suddenly sugar suit summer sun sunlight sunny
supermarket suppose sure surprise surprised sweater sweet swim swimming switch system table take talent talk tall task taste teach teacher team tear
teenager telephone television tell temperature temple ten tennis terrible test text textbook than thank that the theater their them then there there's
these they thick thin thing think thinking third thirsty this those thought thousand thousands three through throw ticket tie tiger tight time tiny
tip tired title to today together tomorrow tonight too tool tooth top topic total touch tour tourist toward towel tower town toy traffic train travel
traveler tree trick trip trouble truck true truth try turn two type ugly umbrella uncle under understand unhappy uniform university until up update
upstairs us use used useful user usual usually vacation vegetable vegetarian very video village violin visit visitor voice wait wake walk wall wallet
want war warm was wash watch water waterfall wave way we weak wear weather website wedding week weekday weekdays weekend weekly weight welcome well
were west wet what wheel when where which while white who whole why wide widely wife wild will win wind window winner winter wish with without woman
women wonder wonderful wood wooden word work worker world worry worst would write writer writing wrong year yellow yes yesterday you young your
yourself zero zoo
add care made grew held began built went came gave took ran saw said told thought such yet extra exit skip habit grab cover handy damage
`.trim().split(/\s+/);

const PHRASES = `a bit; a few; answer the phone; at least; across from; all right; any chance; any idea; any idea ...?; at the moment; battery life; be able to; be free; be late; be new; be out; be out of; be ready; clean up; click on; coffee shop; computer lab; cooking class; day off; different types of; dance studio; drama club; farmers market; feel free to; fellow students; find out; find your way; first-year student; free time; front desk; get done; get started; get there; get to; go hiking; go out; go well; grocery store; group work; have fun; have time; help section; help you find; help you with; how often; ice age; in a hurry; in front of; internet access; just learned; last night; leave from; let me know; like going; live music; log in; look for; make it; make it to; meeting room; mobile app; must attend; next to; not free; of course; on campus; on sale; on time; online course; online sales; online shopping; post office; right now; science building; sign in; sign up; sign up for; social media; start at; student id card; study group; study room; subway station; surprise party; swimming pool; take a break; that works.; the night before; to be safe; train station; travel date; turn off; turn on; volunteer work; want to know; work on; would be best; for sale; free entry; put on; student union; study materials; cash register`.split(/;\s*/);

const EASY = new Set([...WORDS, ...PHRASES]);
// 어미를 떼면 쉬운 단어와 겹치지만 따로 외워야 하는 단어
const KEEP = new Set('finding findings setting settings lasting shared landed called banking mixed forked picked leading housing timing grading spacing mapping covering cutting striking gathering programming positioning promising reasoning screening seasoned fasts models networking states holds limiting guided conditions towering goods powered experienced researched'.split(' '));

export const bases = (w: string) => {
  const out = [w];
  if (/ies$/.test(w)) out.push(w.slice(0, -3) + 'y');
  if (/s$/.test(w) && !/ss$/.test(w)) out.push(w.slice(0, -1));
  if (/es$/.test(w)) out.push(w.slice(0, -2));
  for (const [end, cut] of [[/ed$/, 2], [/ing$/, 3]] as const) if (end.test(w)) {
    const stem = w.slice(0, -cut);
    out.push(stem, stem + 'e', stem.replace(/(.)\1$/, '$1'), stem.replace(/i$/, 'y'));
  }
  return out;
};

export function isEasy(english: string): boolean {
  const w = english.trim().toLowerCase();
  if (EASY.has(w)) return true;
  return !w.includes(' ') && !KEEP.has(w) && bases(w).some(b => b.length > 2 && EASY.has(b));
}
