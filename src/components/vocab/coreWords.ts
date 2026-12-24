import { bases, isEasy } from './easyWords';

/**
 * '핵심' — 기출단어 가운데 중상위 토플 단어만 (DAY 마다 3분의 1쯤).
 * 아래 중하위 단어와, 숙어 가운데 CORE_PHRASES 에 없는 것을 뺀 나머지가 핵심이다. 새로 등록된 단어는 목록에 넣기 전까지 핵심으로 본다.
 */
const MID = new Set(`
abandon ability academic access accessible accomplish accomplished accomplishment account accuracy accurate achievement activities activity additional
adjust admission adult adulthood advanced advances advantage advise adviser advisor affect afford affordable agreement agricultural agriculture alike
allow allowed allowing analyze ancient announcement annual anonymously anxiety apologize appearance appears appetizer appliance applicant application
apply appoint appointment appreciate appreciation approach architecture arctic argument arrange arrangement article artistic assemble assignment
assist assistance assistant associated assume astronomy atmosphere attach attached attend attendance attendee attention attitude attract attraction
auction audience auditorium author availability available avoid award-winning aware awareness awfully backstage backyard balance ballet banking based
basement beforehand behavior belongings benefit beverage beyond biological blueprint board booth boutique brainstorming branch brand breed brochure
browse budget built-in buried calculate calculator calvin campaign cancel cancellation capabilities capable capacity capture carbon cardboard cardio
career carpool cashier catalog catalogue category cater cautious celebrity central ceremony certificate challenge challenging chamber championship
characteristic charitable charity chart chemical chemistry choir chorus citation claim client climate clue coastal colleague collection colony
combination committee common communicate communication communities community commute compared compass competition complete completely complex
component compose composer concentrate concerned conclusion condition conditions conference confidence confident confirm conflict confuse connect
connection conquer consider consistent constant constantly construction consume consumer contact contain container content context continuous contract
contrast contribute contribution convenience convenient cooperation cooperative cost-effective costume courier course crack creative creativity
creature creatures crew critic critical criticism crystal cuisine cultural curiosity curious current currently curves customize cutting dairy damaged
database dawn deadline debate decade decline decorate decrease dedicate dedicated define definition delay delayed delivery demand demanding department
dependable deposit designed desirable desire despite destination destruction detail detailed details detect detection determine develop device diet
dietary digital dinner disagree disappointed disappointing disaster discomfort discount discourage discuss discussion display distance distract
distracted distracting distribute diverse diversity document documentary donation dormitory dough draft dramatic drawback drawer drill drop-off
dropped dynamic eco-friendly economic economist edge edit edited editing edition editorial educational effect effective efficiency efficient effort
eggs elementary eliminate email emotional employ employee employer employment enable encourage encouraged encourages engineering enjoyable enroll
enrollment entertainment enthusiast entire entrance environmental episode equality equally equipment eruption especially essential establish evaluate
evaluation evenly eventually exception exchange exhaust exhibit exhibition exhibits existing exit expand experiment experimentation experimenting
exploration explore explosion export expose exposure express extend extinct extra extreme fabric fabulous facilities facility factor factors fair
familiar far-reaching fascinating fashionable faucet favorable feature features feedback fertilizer fiction figure filmmaker filter finalize finance
financial finding findings flexibility flexible flooding flour flyer footprints foreign form formal format formation former forming formula forum
founded frequency frustrated frustrating fuel fulfill fulfilled function functional funding fundraiser fundraising furniture galaxies galaxy gallery
gathering gear gender generation gently giveaway glimpse global glue goods government governments grab gradually graduation gravity greater grocery
groundwater growth guarantee guaranteed guidance guideline habit handle handout hands-on hardworking harm harmful harvest headphones highlight hiking
historian historians historic history hive horizontal hospitality host hub humidity hunting identical identification identify identity illness imagine
immediately immerse immigrant impact import importance impressed improvement include inconvenience incorrect increase increased increasing incredible
incredibly independence independent independently indicate individual individuals industries industry inequality infection influence ingredient
insecure insert inside inspiration inspire inspiring install installation instant institutions instruction instructions instructor insurance intended
interact interaction interactions interactive interior internship interpret interpreter interrupt interruption interview introduced introduction
introductory invest investment invite involve involves issue item job join joint journal journalism judge keynote keyword knowledge knowledgeable
label laboratory landed landlord landmark landscape landscapes lasting launch layer layers layout leading leak lecture lend librarian limestone limit
limited line link literary literature located location lodging lounge lunar lung luxury machinery maintain major majority mammal manage management
manual manufacture manufacturer manufacturing mapping marine marked marker marketplace mat match material materials measure measuring meeting melting
membership memorable mental mention merchandise merchant merchants methods mid-term mild military mineral minimize minority misplace misplaced mission
mix mobility models modern moisture monitor mood motivate motivating motivation multiple mystery napkin navigation network networking newsletter
nonprofit nonstop note-taking notice novel numerous nutrition nutritious objection obligation observations observe observed obstacle obvious
occasional occupation occupy occur off-campus offer officer official offline opening operate opinion opportunity option optional orbit orchestra
ordinary organic organize organized organizer organizing outage outcome outdated outdoor outlet outline overall overdue overnight overseas oversized
own ownership oxygen package pamphlet panel paperwork participant participate participation particle particular particularly pastries pastry patterns
pause payment peaceful peacefully pebble pedestrian peer perform performance performed performer period permanent permanently permission personal
personalized pharmacy photography physical physically picnic plant-based plants plastics platform plot policy political politics pollution popular
population portable portfolio portion positioning positive possibility poster pottery pour poverty powered powerful precious precisely predict
predictable preference preheat preparation prepare presence presentation press pressing pressure prevent previous previously primarily primary
principle print printed priority privately prize process processing processor produce produced production productive productivity professional
professionals profit programming progress prohibit project projector promote promotion promotional prompt properly property proposal protect protein
protest provide provided psychologist publication publicity publish purchase purpose quality quota rack raffle randomly rank rapid rapidly rate
reaction realist realize reasonable reassure receipt receive reception recipient recognition recognize recommend recommendation recover recovery
recreation recruit recyclable recycle reduce refer reference reflect refreshment refreshments refund regional regions register registration regular
regularly regulations rehearsal reject rejection related relationship relax release relevant reliability reliable religious remain remaining remind
reminder remote remove renew renovation rent repair repeat replace report reporter represent representation representative reputation request require
requirement requires reschedule rescue research resend reservation reservations reserve reserved resident residential resource resources respect
respond response responsibility responsible restore restrict restriction result retail return reveal review revise revised revision reward rhythm risk
role room rotation roughly row rumor rural sample satellite satisfaction scale scenic scholar scholarship score screening screw script sculpture
search season seasonal section secure secured select selected selection self-expression semester seminar sensitive sensor sensors separate session
set-up setting settings settle settled settlement severe shallow share shared sharp shelter shipment shortage shortcut showcase shuttle sightsee
signal signals significant similar sink skeleton skeletons skip skyline skyscraper slightly slippery smudge snack socially societies society software
soil solution sort souvenir spare specialist specialized species specific specifically speech spiritual split spot spread stable stadium staff
standard state states status steady steam steps still stock storage strategic strategies strategy stream streetlight strength strengthens stretch
structure structured structures studio style subject submission submit subscriber substance successful successfully sudden suggest suggestion suggests
suit suitable superior supervise supervisor supplied supplies support supported supportive surface surfaces surprisingly surroundings survey survival
survive suspend suspicious switch syllabus symptom system tablet tag tailor task teammate teamwork technical technique techniques technology telescope
temperature temporarily temporary term terms territory theft theme theory thoughtful threat threaten three-dimensional thrilling tidy tighten
time-consuming timing title token tone topic track tradition traditional tragedy trail trainee transfer transport transportation trap tray treadmill
treasure treat treatment treetop trend trial tunnel tutor tutorial tutorials tutoring twin typical typically unavailable uncomfortable understand
understanding uneven unfamiliar unfortunately uniform unique unit unite universal unsure upcoming update upgrade upload urban urgent user usual vacuum
valuable variable variety various vary vegan vegetable vehicle vendor vertical vibe victory view viewpoint virtual visibility visit volcanic volume
voluntarily volunteer voyage warehouse warmth wasteful waterproof weave webinar website weed well-informed wetland whether wildlife wing wireless
witness workload workout workplace workplaces workshop workstation worship wrap wrapping yet zone
`.trim().split(/\s+/));

const CORE_PHRASES = new Set('adhere to; arise from; pave the way for; grapple with; wrestle with; engrossed in; embedded with; confined to; cloaked in; capitalize on; dispose of; set the stage for; wax and wane; wear and tear; steer clear of; warn against; immune to; tinker with; weigh in; leave a lot to be desired; rock the boat; play it by ear; keep one\'s eyes peeled; pull one\'s weight; hazard a guess; in existence; atmospheric pressure; cognitive bias; cognitive load; confirmation bias; availability heuristic; keystone species; indicator species; optical illusion; tectonic plate; greenhouse gas; greenhouse gases; fossil fuel; fossil fuels; renewable energy; carbon footprint; coriolis effect; neutron star; competitive advantage; civic engagement; loss aversion; social loafing; statement of purpose; residence hall; circulation desk; aren\'t going to cut it; work-life balance; natural selection'.split('; '));

export function isCore(english: string): boolean {
  const w = english.trim().toLowerCase();
  return w.includes(' ') ? CORE_PHRASES.has(w) : !isEasy(w) && !bases(w).some(b => MID.has(b));
}
