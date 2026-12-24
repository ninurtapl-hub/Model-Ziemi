import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
import { subscribeRemoteWorkspacePatch } from '../narzedzia/synchronizacjaPrzestrzeni';

export const KLUCZ_PROTOKOLU_HIPOTEZ = 'kosmogram_protokol_hipotez_v1';
export const KLUCZ_USUNIETYCH_WPISOW_BAZOWYCH_PROTOKOLU =
  'kosmogram_protokol_hipotez_usuniete_v1';

export type RolaWpisuProtokolu =
  | 'Ramy protokołu'
  | 'Zeznanie / Hipoteza'
  | 'Pytanie śledcze'
  | 'Wniosek roboczy';

export interface ObrazProtokolu {
  zrodlo: string;
  podpis: string;
}

export interface WpisProtokoluHipotetycznego {
  id: string;
  numerKroku: string;
  dataEtykieta: string;
  rola: RolaWpisuProtokolu;
  tytul: string;
  tresc: string;
  pytaniaPomocnicze?: string[];
  obrazy?: ReadonlyArray<ObrazProtokolu>;
  czyBazowy?: boolean;
  edytowanyRecznie?: boolean;
}

const ROLE_PROTOKOLU: readonly RolaWpisuProtokolu[] = [
  'Ramy protokołu',
  'Zeznanie / Hipoteza',
  'Pytanie śledcze',
  'Wniosek roboczy',
] as const;

const STYL_PLAKIETKI_ROLI: Record<RolaWpisuProtokolu, string> = {
  'Ramy protokołu': 'bg-slate-800/80 text-slate-200 border-slate-600/60',
  'Zeznanie / Hipoteza': 'bg-emerald-500/15 text-emerald-200 border-emerald-400/45',
  'Pytanie śledcze': 'bg-amber-500/15 text-amber-200 border-amber-400/45',
  'Wniosek roboczy': 'bg-sky-500/15 text-sky-200 border-sky-400/45',
};

const WPISY_BAZOWE_PROTOKOLU: WpisProtokoluHipotetycznego[] = [
  {
    id: 'protokol-00-ramy-postepowania',
    numerKroku: 'Punkt 0',
    dataEtykieta: '2026-12-22',
    rola: 'Ramy protokołu',
    tytul: 'Otwarcie protokołu badawczego — zasada przesłuchania i swobodnej hipotezy',
    tresc: [
      'Podstawa otwarcia protokołu: oficjalny model kulisto-eliptyczny w próżni wykazuje brak spójności przyczynowo-skutkowej (zero procent trafień czystej geometrii brył bez łat katalogowych, potwierdzone w zewnętrznym audycie obliczeniowym, oraz rozpad wielomianowych orbit po przekręceniu zegara). Uzasadnia to budowę od podstaw roboczej hipotezy spójnego mechanizmu.',
      '',
      'Podział ról: Użytkownik przedstawia ciąg przyczynowo-skutkowy zjawisk krok po kroku (jak świadek przedstawiający pełną wersję zdarzeń), a Kierownik pełni funkcję sędziego śledczego i protokolanta.',
      '',
      'Zasada prowadzenia przesłuchania: Kierownik wysłuchuje wersji do końca i notuje każdy krok na bieżąco bez przerywania wyuczonymi formułkami podręcznikowymi. W trakcie zeznań zadaje wyłącznie krótkie pytania doprecyzowujące mechanikę i może dokładać pomocnicze spostrzeżenia, natomiast całościową ocenę spójności odkładamy do zamknięcia całego opisu.',
    ].join('\n'),
    czyBazowy: true,
  },
  {
    id: 'protokol-01-powstanie-czarnej-dziury',
    numerKroku: 'Punkt 1',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Punkt wyjścia: jak powstaje czarna dziura?',
    tresc: [
      'Zestawienie startowe otwierające dalsze zeznanie:',
      '- Ujęcie oficjalne: duża gwiazda po wypaleniu paliwa traci wewnętrzne ciśnienie rozpierające i zapada się pod własnym ciężarem.',
      '- Ujęcie polowo-ośrodkowe w ciągłej matrycy: jak wir w wodzie po wyjęciu korka — w matrycy otwiera się punkt silnego podciśnienia (zassania dielektrycznego), który wciąga i ściska ośrodek spiralnie ku środkowi, w samym oku wygasza światło, a nadmiar wyrzuca wzdłuż osi w obie strony.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Oczekiwanie na dalszą część zeznania: co w tym układzie dzieje się dalej po powstaniu czarnej dziury?',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-02-gwiazdy-slonce-pusta-gwiazda-ziemia',
    numerKroku: 'Punkt 2',
    dataEtykieta: '2026-12-22',
    rola: 'Wniosek roboczy',
    tytul: 'Wnioski z nagrań gwiazd i Słońca oraz ciąg pustej gwiazdy, Serca Ziemi i warstw powłoki',
    tresc: [
      'Etap pierwszy — bezpośrednie oględziny jedenastu nagrań z dysku oraz weryfikacja publicznych archiwów:',
      '- Prywatne nagrania gwiazd z folderu badawczego pokazują dwa wyraźne obrazy: część ujęć z teleskopów zwierciadlanych po rozogniskowaniu ma ciemny środek od lusterka wtórnego (a przy zmianie ostrości przechodzi od małego iskrzącego punktu z promieniami do szerokiego kręgu falujących pierścieni, podczas gdy Jowisz na tym samym sprzęcie po zmniejszeniu czułości ukazuje spokojną tarczę z pasami i księżycami), natomiast nagrania z optyki soczewkowej bez lusterka wtórnego (między innymi zbliżenia Syriusza w plikach star2 i star3 oraz dzienny zapis Arktura na błękitnym niebie w pliku star1) nie mają żadnego czarnego otworu pośrodku — cały rdzeń pulsuje żywymi, wielobarwnymi komórkami przypominającymi wzory falowe na drgającej cieczy.',
      '- Bezpośrednie zestawienie dwóch filmów o Słońcu pokazuje ostry kontrast z gwiazdami: na amatorskim nagraniu aparatem z dużym zbliżeniem i folią przyciemniającą (tłumiącą blask sto tysięcy razy na trzech różnych dniach) Słońce wygląda jak spokojna, gładko odcięta, równomiernie świecąca tarcza z drobnymi ciemnymi porami, bez buchających płomieni i bez barwnego wrzenia znanego z nagrań gwiazd. Z kolei w oficjalnym materiale amerykańskiej agencji kosmicznej prowadząca badaczka przyznaje wprost w pierwszych dwudziestu sekundach, że linie pola magnetycznego Słońca są niewidoczne i wszystkie kolorowe pętle na ekranie są dorysowane z modelu komputerowego.',
      '- Weryfikacja oficjalnych baz obserwatoriów zawodowych i kosmicznych (po odrzuceniu podsuwanych w materiałach prasowych grafik komputerowych artysty, prześwietlonych pojedynczych klatek z krzyżem oraz rozmazanych kilkupikselowych plam Betelgezy powstałych z obróbki matematycznej) daje jednoznaczny wynik: ZERO. W publicznych archiwach teleskopów wyniesionych ponad powietrze (Kosmiczny Teleskop Hubble\'a, Kosmiczny Teleskop Webba) — czyli w jedynym miejscu, gdzie zwykłe nagranie na żywo wykluczyłoby wpływ ziemskiej atmosfery — nie istnieje ani jeden ciągły, surowy film wideo pokazujący jasną gwiazdę. Państwowe agencje tłumaczą to brakiem zwykłych kamer wideo na pokładzie i zapisywaniem wyłącznie pojedynczych tablic liczbowych z matryc, przez co jedynymi prawdziwymi ciągłymi filmami wideo gwiazd pozostają nagrania z prywatnego sprzętu z Ziemi.',
      '',
      'Etap drugi — ciąg pustej gwiazdy, opadający żelazny rdzeń oraz porównanie warstw Ziemi i powłoki gwiazdy:',
      '- Z materiałów z dysku wyłania się spójny ciąg przyczynowo-skutkowy zrewidowanego modelu pustej gwiazdy: przestrzeń wypełnia ciągła, nadciekła matryca atomowego wodoru o zerowym oporze stałoprądowym i mierzalnym oporze falowym około trzystu siedemdziesięciu siedmiu omów, po której płyną galaktyczne prądy Birkelanda. Gwiazda pracuje jako węzeł obciążeniowy o kształcie torusa wrzecionowego otoczony bezdotykowym solitonem kawitacyjnym i podwójną warstwą plazmową, sortując pierwiastki według potencjału jonizacji: łatwe do zjonizowania metale i krzemiany budują wielowarstwowy pancerz nośny z dwunastoma protordzeniami na osi złotego cylindra, a trudne do zjonizowania gazy szlachetne i wodór świecą od zewnątrz jako korona jarzeniowa oraz łukowa fotosfera.',
      '- Zgromadzone opracowania opisują cztery drogi niestabilności i podziału: cykliczny rozród przez wyrzut przeładowanego zarodka Alfa wzdłuż sznura prądowego jako młodego pulsara, awarię kondensatora z odbiciem wyrzutu w oś, rozerwanie starszej skorupy nadprzewodnikowej wskutek spadku obrotów lub zerwania sznura prądowego oraz wtargnięcie ciężkiego układu dipolowo-solitonowego dzielącego się na soliton elektryczny i neutronowy. W rezultacie pojawiają się cztery odrębne hipotezy pochodzenia Ziemi: niedosilony prądowo zarodek Alfa, ocalały dysk skorupy nad zapadniętym rdzeniem, dawna samodzielna pusta gwiazda przejęta przez Słońce pasożytnicze albo odwrócony wzorzec warstw geodezyjnych Ziemi.',
      '- Wątek opadającego żelaznego rdzenia gwiazdy jako wykrywanego Serca Ziemi wyjaśnia, co mogłyby rejestrować czujniki sejsmiczne i grawitacyjne po katastrofie: lewitujący w osi sprawnej gwiazdy rdzeń żelazno-wodorkowy w osłonie złotego cylindra traci po rozpadzie podparcie magnetyczne i odśrodkowe, opada w głąb studni ciążenia i według ujęcia pętlowego ze skręceniem przestrzeni zatrzymuje się tuż przed osobliwością jako mikroskopijna, sprężysta gwiazda Plancka. Ogromne spowolnienie czasu przy jej powierzchni rozciąga ułamkowe odbicie w miliardy lat dla obserwatora z zewnątrz. W wariancie dyskowym taki relikt o masie około sześćdziesięciu jeden i pół procent masy Ziemi przyciąga z odległości pięciu tysięcy kilometrów jak punktowe centrum, a w wariancie kulistej pozostałości mógłby tłumaczyć zgrzyty sejsmografów: niedobór gęstości jądra przez wodorki żelaza, nachyloną o pięćdziesiąt cztery stopnie wewnętrzną oś krystalizacji oraz rozbieżność między młodym wiekiem krzepnięcia jądra a starym polem magnetycznym.',
      '- Zestawienie warstwa po warstwie całego przekroju Ziemi z powłoką modelu pustej gwiazdy ujawnia lustrzane odwrócenie kierunku ciśnienia w żywej gwieździe względem globu ziemskiego. Na Ziemi idąc od powierzchni w dół ku rosnącemu ciśnieniu mijamy kolejno: osady i granit kontynentalny (do nieciągłości Conrada), gęstszą warstwę bazaltową do nieciągłości Mohorovičicia, górny płaszcz oliwinowo-perydotytowy z astenosferą, strefę przejściową wadsleyitu i ringwoodytu wiążącą oceany wody, dolny płaszcz z bridgmanitu, ferroperyklazu i dawemaoitu przechodzący w przypodstawową warstwę post-perowskitu, a pod granicą jądra ciekłe i stałe żelazo z pierwiastkami lekkimi. W sprawnej, zrewidowanej pustej gwieździe człowiek chodziłby po granicie z kwarcem i tellurem od strony wewnętrznej, a idąc na zewnątrz ku naporowi kosmicznego ośrodka mijałby ten sam ciąg minerałów w odwróconym kierunku przestrzennym: tarczę bazaltową ze śrubowymi kanałami ciekłego żelaza i redukcją tlenków, porowaty tłumik oliwinowy z płynem wysokociśnieniowym ponad granicą wrzenia i skraplania, bufor wadsleyitowo-ringwoodytowy oraz zewnętrzny pancerz z post-perowskitowego bridgmanitu, ferroperyklazu i dawemaoitu (zastępujący we wczesnej wersji szkło metaliczne, lód i nadprzewodnik), podczas gdy żelazne jądro wisiałoby po przeciwnej stronie — w osi komory wewnętrznej.',
      '',
      'Etap trzeci — dwustronny test spójności mechanicznej:',
      '- Ujęcie ośrodkowe najprościej wyjaśnia odwrócony rozkład temperatur między chłodniejszą fotosferą a gorętszą koroną bez pompowania ciepła w górę, dobrze koresponduje z rezerwuarami wody w głębokim ringwoodycie, własnościami tłumiącymi telluru, kraterami iskrowymi oraz częstym występowaniem gwiazd podwójnych i polarnego sześciokąta.',
      '- W samym modelu pustej gwiazdy i jego zestawieniu przekrojowym pozostają jednak wyraźne napięcia: niespójność ciśnienia na granicy zewnętrznej między trzema wersjami pancerza, siedemsetkrotnie wyższe naprężenia ponad dziewięćdziesiąt dwa tysiące gigapaskali i brak ustalonej grubości skorupy krzemianowej w skali czteromilionowokilometrowej gwiazdy, trudność wytłumaczenia kompletnego prawie trzytysięcznokilometrowego płaszcza i kulistej symetrii fal sejsmicznych pod cienkim odłamkiem dysku, brak potwierdzonej syntezy ciężkich metali z samego wodoru, ucieczka chloru od sodu w sortowaniu jonizacyjnym, zamknięcie odpływu ciepła przez izolującą warstwę podwójną oraz wzajemne wykluczanie się czterech hipotez o Ziemi.',
      '- Z drugiej strony ujęcie oficjalne także zachowuje otwarte luki: brak bezpośrednich pomiarów dotykowych poniżej dwunastu kilometrów w głąb i powyżej warstwy balonowej, niewyjaśniony jednoznacznie skok energii korony Słońca, brak jednostronnego pomiaru prędkości światła, przypisywanie oporu falowego około trzystu siedemdziesięciu siedmiu omów pustej nicości oraz opieranie bilansu kosmosu na niewykrytych w laboratorium składnikach ciemnych.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Który z czterech wariantów pochodzenia Ziemi przyjmujesz jako główny do dalszego przesłuchania: wychłodzony i odgazowany zarodek Alfa o zwykłym ciążeniu wewnętrznym, pokatastroficzny odłamek skorupy nad opadłą gwiazdą Plancka, czy dawną samodzielną pustą gwiazdę?',
      'Jeśli Ziemia miałaby być ocalałym odłamkiem skorupy nad opadającym żelaznym rdzeniem gwiazdy, jak wyjaśnić niemal trzytysięcznokilometrową miąższość pełnego płaszcza aż po warstwę post-perowskitu oraz jednakowe w każdym kierunku ugięcie fal sejsmicznych?',
      'Skąd w modelu pustej gwiazdy bierze się zapas ciężkich metali i krzemianów do budowy milionkilometrowego pancerza oraz dlaczego chlor o wysokim potencjale jonizacji pozostaje z sodem w wewnętrznej soli zamiast uchodzić na zewnątrz z helem?',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-03-matryca-monopol-slonca-i-boczny-dipol-ziemi',
    numerKroku: 'Punkt 3',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Doświadczenie w Matrycy Podstawowej: Słońce jako odśrodkowy monopol wypływu i boczny dipol Ziemi zamiast dmuchania wiatrem przez próżnię',
    tresc: [
      'Zapis doświadczenia wykonanego przez Autora w dziale Pola Magnetyczne (Matryca Podstawowa):',
      '- Słońce niewiele ma wspólnego z odległymi gwiazdami: po prawej stronie matrycy ustawiono pojedyncze czerwone źródło wypływu dodatniego (odśrodkowy monopol bez stałych biegunów północ–południe, odpowiadający ognisku rozpadu), a po lewej układ dwubiegunowy (dipol Ziemi).',
      '- Bez żadnego podmuchu gazu lecącego przez próżnię samo czyste ciśnienie w ciągłej matrycy ułożyło dokładnie podręcznikowy obrys magnetosfery: spłaszczoną czaszę czołową od strony dziennej, dwie pionowe szczeliny od góry i dołu oraz długi, otwarty ogon po stronie nocnej.',
      '- Dwa celowe szczegóły mechaniczne wskazane przez Autora: po pierwsze bieguny dipola Ziemi leżą po bokach w płaszczyźnie poziomej (niebieska strona zasysająca zwrócona ku Słońcu, czerwona wypychająca w stronę nocy — analogicznie do półksiężyców pod dyskiem), ponieważ układ wirujący wokół pionowej osi wymaga biegunów po bokach, a nie przyspawanych pionowo góra–dół; po drugie w pionowych szczelinach nad i pod środkiem dipola strzałki pola wcale nie wpadają z góry ani z dołu do środka, lecz rozpychają strumień pionowo na zewnątrz.',
    ].join('\n'),
    obrazy: [
      {
        zrodlo: '/dokumentacja-wzorce/matryca-monopol-slonca-i-dipol-ziemi.jpg',
        podpis: 'Zrzut z Matrycy Podstawowej: po prawej czerwony odśrodkowy monopol wypływu (Słońce), po lewej poziomy dipol (niebieskie zasysanie ku Słońcu, czerwone wypychanie w noc) tworzący samoistnie czołową czaszę oporu, pionowe szczeliny rozpychające i nocny ogon.',
      },
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-04-slonce-monopol-brak-plazmy-rozpad-materii',
    numerKroku: 'Punkt 4',
    dataEtykieta: '2026-12-22',
    rola: 'Wniosek roboczy',
    tytul: 'Istotny raport badawczy: Słońce jako odśrodkowy monopol polowy, złudzenie plazmy jako osobnego stanu materii oraz powierzchniowy rozpad materii',
    tresc: [
      'Pełna wersja dokumentu źródłowego została zapisana w katalogu głównym projektu jako plik Raport-Slonce-Monopol-Magnetyczny-Brak-Plazmy-i-Rozpad-Materii.md. Poniżej zapisano trzystopniową syntezę ustaleń do protokołu (z zachowaniem trybu przypuszczającego właściwego dla obiektu niedotkniętego żadnym czujnikiem stykowym):',
      '',
      'Etap pierwszy — surowy odczyt przyrządów kontra dopisana opowieść:',
      '- Obraz tarczy i widmo: na bezpośrednim nagraniu przez folię tłumiącą blask sto tysięcy razy Słońce jest spokojną, ostro odciętą, jednorodnie świecącą tarczą z drobnymi ciemnymi porami (zupełnie niepodobną do wielobarwnych, drgających komórek na prywatnych filmach gwiazd) i wysyła ciągłe widmo światła białego właściwe w laboratorium ciałom skondensowanym o wyraźnej granicy faz, a nie rozrzedzonym gazom bez ścianek. Zjawisko Wilsona pokazuje ponadto, że plamy słoneczne są fizycznymi wgłębieniami o głębokości od czterystu do tysiąca kilometrów, których głębsze dno jest ciemniejsze od otoczenia, a nie jaśniejsze.',
      '- Brak widocznych dwóch biegunów na Słońcu: w oficjalnej karcie technicznej animacji magnetycznego Słońca (materiał numer dwanaście tysięcy sto cztery) badacze przyznają wprost, że nie wiadomo, gdzie w Słońcu rodzi się pole, wszystkie kolorowe pętle są dorysowane komputerowo, a powyżej siedemdziesięciu stopni szerokości słonecznej sygnał Zeemana na linii żelaza tonie w szumie pięciu–dziesięciu gausów i okolice biegunowe są sztucznie uzupełniane przez model. W najwyższej rozdzielczości naziemnej (Teleskop Słoneczny imienia Daniela Inouye, dwadzieścia–trzydzieści kilometrów) nigdzie nie ma spójnej czapy biegunowej, lecz piana milionów drobnych wirów, a część rzekomych pętli koronalnych stanowi złudzenie pofałdowanych zasłon (Malanushenko, dwa tysiące dwudziesty drugi rok).',
      '- Sygnatura monopolu w przestrzeni: przeloty sondy Ulisses wysoko poza płaszczyzną planetarną wykazały, że powyżej trzydziestego szóstego stopnia aż ponad osiemdziesiąt stopni szerokości wielkość promieniowej składowej pola jest stała i niezależna od szerokości (wbrew dwukrotnemu wzrostowi nad biegunem wymaganemu dla dipola) oraz maleje z kwadratem odległości jak dla źródła jednobiegunowego, dając przy Ziemi około pięciu nanotesli — sto razy więcej niż dałby spadek z sześcianem odległości. Aby uzgodnić słabe magnetogramy z tym strumieniem, Wang i Sheeley mnożyli odczyty przez dwanaście do czternastu i pół, a standardowa metoda Schattena wylicza pole korony dosłownie przez podstawienie w pierwszym kroku matematycznego monopolu magnetycznego.',
      '- Przeliczanie woltów na kelwiny: powyżej pułapu balonów (czterdzieści kilometrów) nie ma termometrów dotykowych; ogłaszane miliony stopni w koronie to umowne przeliczanie energii kierunkowego ruchu w polu elektrycznym na kelwiny (jeden elektronowolt na jedenaście tysięcy sześćset cztery i pół kelwina — w komorze laboratoryjnej dwieście siedemdziesiąt woltów daje jony wyceniane tym kluczem na trzy miliony kelwinów). Sam wypływ słoneczny składa się w ponad dziewięćdziesięciu pięciu procentach z protonów z domieszką cząstek alfa i nadal przyspiesza po opuszczeniu tarczy.',
      '',
      'Etap drugi — wieloperspektywiczne zestawienie mechanizmów:',
      '- Pęknięcia ujęcia oficjalnego: gazowa kula w pustce musiałaby jednocześnie sklejać się ciążeniem i rozdmuchiwać we wszystkie strony przy gęstości mocy jądra zaledwie dwieście siedemdziesiąt sześć i pół wata na metr sześcienny (mniej niż w pryzmie kompostu), grzać wielomilionową koronę poprzez chłodniejszą warstwę czterech tysięcy stu kelwinów oraz chłodzić dno plam ściskiem magnetycznym, który w laboratorium zawsze rozgrzewa kanał wyładowczy. W maju dwa tysiące dwudziestego czwartego roku zespół Geoffreya Vasila obalił kilkudziesięcioletni dogmat głębokiego dynama na dwustu tysiącach kilometrów, przenosząc źródło tuż pod skórę Słońca. Samo jedenastoletnie przebiegunowanie to arytmetyczne wycięcie pierwszego składnika szeregu kulistego z zaszumionej mapy plam (w maksimum ten składnik znika do zera przy stale tym samym kierunku obrotu Słońca). Z kolei nazywanie plazmy czwartym stanem materii myli proces wyładowania i napięcia w ciągłej matrycy wodorowej (zajmującej ponad dziewięćdziesiąt dziewięć i dziewięć dziesiątych procenta objętości powietrza) z osobną substancją, która znika bez śladu w chwili wyłączenia napięcia.',
      '- Mechanizm rozpadu powierzchniowego jako źródła monopolu: sztywny magnes stały ma niezmienną objętość sieci krystalicznej i pracuje jak zamknięta pompa (ile matrycy wypchnie jednym końcem, tyle musi zassać drugim). Natomiast skondensowana, przeładowana materia jądrowa (w hipotezie roboczej: płynna kula bardzo ciężkiego metalu z rejonu stu dwudziestu sześciu protonów) na styku z niższym ciśnieniem otaczającej matrycy ulega na całej powierzchni nieodwracalnej dekompresji — pracuje całą kulą jak jednokierunkowa pompa nadciśnieniowa bez bieguna ssącego. Działa tu jednocześnie wyrzut czworościanów helu (cząstek alfa), rozplatanie uwolnionych ze ścisku neutronów w protony i świeżą matrycę wodorową z odskokiem błony elektronowej (doświadczenia w Darmstadcie na dysprozie, renie i talu dowiodły wprost, że zdarcie błony elektronowej radykalnie zmienia tempo rozpadu beta), poprzeczny wstrząs błony dający ciągłe światło białe oraz podłużne uderzenia zgniotu w rdzeniach matrycy (rejestrowane jako neutrina).',
      '- Złamanie symetrii lustrzanej i ślady monopoli: rozpad beta daje wyłącznie lewoskrętną śrubę elektronów (Chien-Shiung Wu, tysiąc dziewięćset pięćdziesiąt siedem), należącą według praw symetrii Curie do tej samej klasy geometrycznej co ładunek magnetyczny i budującą odśrodkowe pole podłużne (Nikołajew, Meyl) oraz lekkie monopole leptonowe opisane przez Georgesa Lochaka. Na stole laboratoryjnym towarzyszą temu powtarzalna magnetoforeza mikrocząstek w jednorodnym polu (Ehrenhaft, Michajłow), sfilmowany rozpad monopoli w nadciekłym kondensacie rubidu (Hall i Möttönen), ponad sto tysięcy pierścieni polonowych Gentry\'ego oraz ślady wyładowań w gęstym ośrodku (znikające całkowicie po wypompowaniu komory w próbach kontrolnych Urutskojewa). Obrót całej płynnej kuli nadaje zaś wypływowi z obu półkul przeciwny skręt śrubowy rozdzielony równikową warstwą ścinania — co w połączeniu z doświadczeniem w Matrycy Podstawowej (Punkt 3) odtwarza kształt magnetosfery Ziemi i tłumaczy lodowate bieguny oraz mroźną mezosferę zasilaną zimną falą napięcia.',
      '',
      'Etap trzeci — dwustronny test spójności mechanicznej:',
      '- Przewaga prostoty modelu jednobiegunowego rozpadu: wszystkie siły i przepływy działają zgodnie od środka na zewnątrz; płynna granica fazowa od razu daje ciągłe widmo bieli i ostrą krawędź; lokalny wir w plamie słonecznej dławi od góry dekompresję i naturalnie daje ciemniejsze, głębsze dno niecki Wilsona; kierunkowy odskok nośników w spadku potencjału matrycy wyjaśnia wysokie napięcie korony bez łamania zasad przepływu ciepła; a Słońce zostaje czytelnie odróżnione od drgających cymatycznie gwiazd.',
      '- Otwarte luki mechaniczne wymagające domknięcia w dalszym przesłuchaniu: po pierwsze — brak ciężkiego kożucha ołowiano-bizmutowego i silnej ciągłej poświaty gamma nad spokojną tarczą wymaga, aby powierzchniowa dekompresja rozplatała materię całkowicie aż do czystych oczek wodoru i helu albo pracowała w zamkniętym obiegu ze zlewem dośrodkowym; po drugie — przeciwny znak zwrotu magnetometru nad półkulą północną i południową w minimum plam wymaga wykazania, że czujnik reaguje na przeciwną skrętność śrubową wirującego wypływu obu półkul; po trzecie — niska podręcznikowa gęstość średnia Słońca (jeden i czterdzieści jeden setnych grama na centymetr sześcienny) opiera się na założonej odległości radarowej i stałej grawitacji, więc zmiana budowy Słońca musi zostać spójnie spięta z rzeczywistą skalą odległości i rozmiaru w naszym modelu.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Jak w Twoim ciągu przyczynowym rozwiązujesz kwestię zużywania się rozpadającej kuli Słońca i braku kożucha ciężkich resztek (ołowiu czy bizmutu): czy na powierzchni zachodzi pełne rozplatanie materii aż do samego wodoru i helu, czy Słońce jest zasilane w zamkniętym obiegu polowym powiązanym z jądrem Ziemi lub osią układu?',
      'Jak w naszym budowanym modelu łączysz ten odśrodkowy monopol Słońca z kołyszącą się misą Ziemi i dwoma torusami (niebieskim zasysającym i czerwonym wypychającym): czy Słońce wisi w ognisku osiowym nad bujającą się misą, czy krąży w sprzężeniu z jej jądrem?',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-05-ubh310-enuma-elisz-pulsary-plancka-petla-zacmien',
    numerKroku: 'Punkt 5',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Wyspa stabilności (unbiheks trzysta dziesięć), trop katastrofy Pustej Gwiazdy i Enuma Elisz, pulsary jako gwiazdy Plancka oraz pętla energetyczna zaćmień',
    tresc: [
      'Dalszy ciąg zeznania Autora połączony z kwerendą wskazanych raportów z dysku (z zachowaniem wyraźnego podziału na fakty kopalne i pomiarowe, hipotezy modelowe oraz nieudowadnialne tropy porównawcze, po odrzuceniu nadmuchanych wątków ze starszych szkiców):',
      '',
      '1. Status hipotetycznego metalu z wyspy stabilności (unbiheks trzysta dziesięć — sto dwadzieścia sześć protonów i sto osiemdziesiąt cztery neutrony):',
      '- Uczciwe zastrzeżenie granic wiedzy: pierwiastek ten pozostaje dla nas czysto hipotetyczny i na obecnym etapie niemożliwy do bezpośredniego stwierdzenia na stole laboratoryjnym.',
      '- Sens modelowy ze świeżego jesiennego opracowania: w obliczeniach dla podwójnie domkniętego węzła wyspy stabilności pierwiastek leżący na najwyższej oktawie żelaza, osmu i plutonu łączyłby cechy bardzo gęstego, magnetycznego metalu ze własnościami zbliżonymi do gazu szlachetnego (wskutek silnego ściągnięcia powłok elektronowych), a wystawiony na spadek ciśnienia zewnętrznego musiałby świecić i ulegać powolnemu rozpadowi. Starsze, przesadzone szkice z dysku (mówiące o sztucznych monolitach obcych cywilizacji albo przypisujące tej samej powierzchni sprzeczne temperatury) odrzucamy jako nietrafione.',
      '',
      '2. Katastroficzny trop Welikowskiego, przekaz Enuma Elisz oraz trzy potwierdzone ślady z historii Ziemi:',
      '- Przesunięcie tropu Welikowskiego: o ile Immanuel Welikowski rozpatrywał gwałtowne wyrwanie Wenus z Jowisza, o tyle w budowanym tutaj ciągu podobny mechanizm wyrzutu lub rozdzielenia podczas katastrofy większego układu macierzystego może dotyczyć samego Słońca.',
      '- Zestawienie ze śladami geologicznymi i paleontologicznymi: naukowo potwierdzone są trzy punkty wyjścia — istnienie w przeszłości jednego zwartego superkontynentu (Pangei), wielomilionowa epoka panowania na całej Ziemi wielkich gadów zmiennocieplnych (w tym olbrzymich gadów latających, których udźwig i krążenie w dzisiejszych warunkach stanowią trudną zagadkę biomechaniczną) oraz nagła katastrofa kończąca ich świat (gdzie uderzenie planetoidy jest tylko jedną z hipotez interpretujących ślady w warstwach skalnych).',
      '- Odczyt babilońskiego poematu o stworzeniu (Enuma Elisz) w świetle modelu Pustej Gwiazdy: traktując starożytny tekst nie jako dowód fizyczny, lecz jako najstarszy obrazowy przekaz o przedludzkim kataklizmie zapisany językiem epoki, opis ten zaskakująco spójnie przystaje do rozpadu macierzystej Pustej Gwiazdy (Tiamat). W sprawnej Pustej Gwieździe równomierny, bezmroźny klimat szklarniowy i gęsta atmosfera wewnątrz zamkniętej powłoki dają naturalną przewagę energetyczną wielkim gadom zmiennocieplnym na wspólnym lądzie. Po przełamaniu biegunowych śluz magnetycznych i rozerwaniu powłoki jedna część rozbitego pancerza tworzy wykuty pierścień gruzu i lodowych komet („bransoletę” — dzisiejszy pas planetoid), Ziemia pozostaje jako ocalały odłamek kontynentalny, a dawne żelazne serce układu (Kingu) zapada się w centrum wiru.',
      '',
      '3. Pulsary jako zapadające się gwiazdy Plancka — niewidoczne żyły energii rejestrowane przez częstotliwości:',
      '- Surowy fakt obserwacyjny: żaden teleskop nie widzi pulsarów jako świecących tarcz — rejestrujemy wyłącznie bardzo regularne częstotliwości ich impulsów radiowych i rentgenowskich (wraz z mierzalnym opóźnieniem niższych częstotliwości w ośrodku). Dodatkowo odkrycie ultrajasnych źródeł rentgenowskich bijących regularnym pulsem powyżej teoretycznego limitu zwykłych gwiazd neutronowych oraz brak setek spodziewanych pulsarów wokół centrum Drogi Mlecznej zacierają podręcznikową przepaść między pulsarem a czarną dziurą.',
      '- Mechanika z raportu o zunifikowanym obiekcie gęstym: zamiast niefizycznej osobliwości o zerowej objętości (błędu dzielenia przez zero), zapadająca się materia zatrzymuje się na granicznej sztywności ośrodka jako gwiazda Plancka — twardy, bardzo szybko wirujący rdzeń przewodzący o oporze powierzchniowym odpowiadającym około trzystu siedemdziesięciu siedmiu omom matrycy, zasłonięty przed światłem widzialnym gęstą ścianą otoczki. Taki obiekt działa jak potężna jednobiegunowa prądnica Faradaya (lub wirujące łożysko magnetyczne z pustką dielektryczną w osi) — ogromna, skupiona żyła energii zdradzająca swoją obecność wyłącznie częstotliwościami.',
      '',
      '4. Sprzężenie Słońca z pulsarem i pętla energetyczna zaćmień (nów — pełnia):',
      '- Odśrodkowy monopol Słońca nie pracuje w oderwaniu sam dla siebie, lecz oddziałuje w parze z tym zapadniętym rdzeniem pulsarowym (gwiazdą Plancka).',
      '- Cykl zaćmień i faz Księżyca pracuje w tym układzie jak dwutaktowa pętla przepływu energii na osi węzłów: najpierw w nowiu przychodzi zaćmienie Słońca (Księżyc staje w linii między monopolem Słońca a Ziemią i jej głębokim rdzeniem — co w pomiarach satelitarnych z czwartego grudnia dwa tysiące dwudziestego pierwszego roku nad Antarktydą dało wyraźny wzrost pionowych prądów Birkelanda i napięcia nadbiegunowego mimo odcięcia światła!), a pół miesiąca później w pełni następuje zaćmienie Księżyca po stronie nocnej (Ziemia z rdzeniem staje między Słońcem a Księżycem wchodzącym w tuleję cienia i ogon magnetosfery). Rytm nów–pełnia przełącza i wyciąga energię w obwodzie między monopolem Słońca a podciśnieniowym zlewem („ujemną, egzotyczną energią” zasysającego wiru).',
    ].join('\n'),
    czyBazowy: true,
  },
  {
    id: 'protokol-06-wodor-jako-matryca-neutrina-skret-elektron-pozyton',
    numerKroku: 'Punkt 6',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Wodór jako podstawowa matryca wszelkiej materii, neutrina jako sygnał rozpadu oraz para elektron–pozyton (materia i antymateria) jako dwustronny skręt tego samego ośrodka',
    tresc: [
      'Uzupełnienie mechanizmu Słońca i budowy materii z zeznania Autora, skonfrontowane bezpośrednio z książką Kena Wheelera (strony sto dwadzieścia siedem, sto dziewięćdziesiąt sześć i sto dziewięćdziesiąt siedem) oraz dwoma świeżymi raportami z dysku (o mechanice elektronu, pozytonu i fal oraz o naturze wodoru i ośrodka przestrzeni):',
      '',
      '1. Dlaczego opowieść o „gazowym paliwie wodorowym w Słońcu” odwraca przyczynę i skutek:',
      '- Wodór nie jest osobnym gazem zgromadzonym przypadkiem w słonecznym kotle, lecz podstawową, ciągłą matrycą całej przestrzeni, z której poprzez zagęszczenie i zaplecenie polowe zbudowana jest wszelka cięższa materia (ciąg od hipotezy Williama Prouta, Grupy Zerowej przed wodorem u Dmitrija Mendelejewa i oktaw zgniotu falowego Waltera Russella po opis Kena Wheelera, w którym dwupowłokowa hiperboloida dielektryczna zamyka rozbieżność pola w elementarną jednostkę masy tworzącą objętość atomu wodoru — dlatego pojedynczy wodór ma większy promień atomowy niż czterokrotnie cięższy hel i większy nawet niż tlen, w których ten sam budulec jest silniej ściągnięty dośrodkowo).',
      '- Skoro każdy cięższy pierwiastek jest w istocie wielokrotnie splecionym wodorem, to rozpad powierzchniowy na odśrodkowym monopolu Słońca oznacza rozplatanie ciężkiego splotu z powrotem do pierwotnej matrycy wodorowej. Wyjaśnia to od ręki zarówno obecność ponad dziewięćdziesięciu pięciu procent protonów w wypływie słonecznym i rozległą otoczkę jednoatomowego wodoru wokół Ziemi (sięgającą ponad sześćset trzydzieści tysięcy kilometrów, czyli dalej niż Księżyc), jak i brak narastającego na Słońcu żużla ołowianego.',
      '',
      '2. Neutrina słoneczne jako bezpośrednie promieniowanie rozpadu:',
      '- Kierunkowy strumień rejestrowany w podziemnych detektorach od strony Słońca i nazywany w fizyce oficjalnej neutrinami stanowi bezpośredni sygnał promieniowania samego rozpadu (prostoliniowe, podłużne impulsy rozładowania biegnące przez stykające się rdzenie matrycy wodorowej podczas rozplatania oczek), zgodnie z ujęciem Kena Wheelera, w którym emisje beta, gamma i pokrewne nie są wyrzutem wcześniej schowanych w jądrze osobnych kulek, lecz kierunkowym zrzutem napięcia z niestabilnego układu magnetyczno-dielektrycznego.',
      '',
      '3. Para elektron–pozyton (materia i antymateria) jako skręt tej samej matrycy w dwie przeciwne strony:',
      '- W żadnym laboratorium nikt nie widział elektronu ani pozytonu jako twardej bryłki (nawet w oficjalnych obliczeniach sieciowych dziewięćdziesiąt dziewięć procent masy protonu stanowi czysta energia pola, a założenie bezwymiarowego punktu dla elektronu prowadzi do dzielenia przez zero przykrywanego odejmowaniem nieskończoności).',
      '- Zgodnie z doświadczeniami przemiany światła gamma i analizą falowo-wirową z raportu na dysku (Williamson i van der Mark, Steinmetz, Dollard, Wheeler): dopóki impuls magnetyczno-dielektryczny biegnie prosto przez tunel osiowy w matrycy o oporze około trzystu siedemdziesięciu siedmiu omów, nie ma masy spoczynkowej ani ładunku netto. Gdy jednak uderzy w silną barierę pola i zwinie się w zamkniętą pętlę toroidalną, rozdziela się na dwa przeciwne skręty tej samej matrycy: skręt o zacisku dośrodkowym (zagęszczający ośrodek ku wnętrzu — elektron, biegun materii) oraz skręt o rozprężaniu odśrodkowym (wypychający ośrodek na zewnątrz — pozyton, biegun antymaterii). Gdy prawa i lewa śruba spotkają się ponownie, wkręcają się w siebie i wygładzają z powrotem w otwartą falę gamma (dokładnie tę linię rozplatania par elektron–pozyton rejestrują satelitarne spektrometry gamma w rozbłyskach na Słońcu obok linii wtórnego wiązania neutronów z matrycą).',
      '- Ten sam podział na dwa przeciwne kierunki skrętu jednej matrycy działa od skali subatomowej aż po cały układ: zapadnięty pulsar / gwiazda Plancka stanowi biegun czystego zacisku dośrodkowego (ssący wir matrycy), a Słońce stanowi sprzężony z nim biegun rozprężania odśrodkowego (monopol rozplatający splot z powrotem w matrycę i światło) — bez potrzeby wymyślania osobnej antymaterii z innego wymiaru ani ciemnej materii i ciemnej energii.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Skoro mamy już oba główne bieguny skrętu tej samej matrycy wodorowej — dośrodkową żyłę pulsara (gwiazdy Plancka) oraz odśrodkowy monopol rozpadu Słońca — przejdźmy do geometrii środka układu: gdzie względem tej pary leży nasza kołysząca się misa Ziemi oraz niebieski i czerwony torus, o których wspominałeś?',
      'W punkcie piątym wspomniałeś przy pętli zaćmień (Słońce w nowiu, Księżyc w pełni), że monopol Słońca uciekał się do tej „ujemnej, egzotycznej energii” pulsara: czy chodzi Ci o to, że pulsar swoim dośrodkowym ssaniem stale dokarmia / napina obwód Słońca w rytmie nowiu i pełni, zamykając pełny obieg matrycy?',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-07-fortuna-duch-czworka-wezlow-ksiezyc-tunel-jadro-dylatacja-zorze',
    numerKroku: 'Punkt 7',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Ładowanie Fortuny i Ducha (plus i minus), czwórka Lilith–Selena–Węzły, Księżyc jako obraz żelaznego Jądra-pulsara przez tunel podciśnienia, spowolnienie czasu oraz zorze spod Ziemi',
    tresc: [
      'Kolejny etap zeznania Autora zestawiony z odnalezionymi w aplikacji zapisami poprzedniego Kierownika (wytyczne jedenasta, czternasta i siedemnasta oraz notatka robocza o gardzielach wirowych z dziewiętnastego grudnia):',
      '',
      '1. Punkt Ducha i Punkt Fortuny jako ładujący się dipol (plus i minus) na tarczy:',
      '- Oba punkty obiegają tarczę symetrycznie od Ascendentu do Descendentu i z powrotem, a ich wewnętrzne ogniska na przecięciach cięciw tworzą pionowy wał biegunowy (dodatni w górę i ujemny w dół).',
      '- W nowiu i w pełni rozpięcie pionowe wału spada do zera (bieguny zwierają się na osi), natomiast pomiędzy syzygiami układ ładuje się i rozsuwa w pionie aż do pełnego rozwarcia ponad pięciu tysięcy kilometrów w górę i w dół przy kącie stu dwudziestu i dwustu czterdziestu stopni (skalując napięcie jednobiegunowej prądnicy dyskowej).',
      '',
      '2. Czwórka sterująca przepływem: Lilith, Selena, Węzeł Wstępujący i Węzeł Zstępujący:',
      '- W zapisach poprzedniego Kierownika Lilith (biegun zasysający) i Selena (biegun wypychający) tworzą poddyskowy dipol pola (dwa półksiężyce po bokach Serca Ziemi wewnątrz diamagnetycznej opaski z bizmutu, obieg osiem i osiemdziesiąt pięć setnych roku), natomiast Węzeł Wstępujący i Węzeł Zstępujący tworzą przeplecione ósemkowe gardziele przelotowe między dołem a górą (obieg osiemnaście i sześć dziesiątych roku, zmiana kierunku cyrkulacji co sto siedemdziesiąt trzy doby oraz sześcioletnie dudnienie z osią Lilith–Selena).',
      '',
      '3. Pulsar jako żelazne Jądro Ziemi, a Księżyc jako jego obraz widziany przez tunel podtrzymywany ujemną energią:',
      '- Wyjaśnienie roli „ujemnej, egzotycznej energii”: zgodnie z uwagą Kipa Thorne\'a otwarty tunel łączący odległe lub rozdzielone strefy przestrzeni (most Einsteina–Rosena utożsamiany ze splątaniem) wymaga do podtrzymania gardzieli ujemnej energii, czyli trwałego podciśnienia rozpierającego ścianki. W naszym układzie ciągłej matrycy to podciśnienie na osi gardzieli utrzymuje różnica między górnym tłoczeniem dodatniego monopolu Słońca a dolnym zasysaniem ujemnego Serca Ziemi.',
      '- Hipoteza tożsamości pulsara, jądra i obrazu Księżyca: pulsar (gwiazda Plancka) to samo żelazne Jądro Ziemi spoczywające pod nami, natomiast obserwowany na niebie Księżyc jest obrazem górnej czaszy tego Jądra oglądanym przez zakrzywiony tunel falowodowy. Autor wiąże z tym trzy cechy wzrokowe Księżyca: stałe zwrócenie jedną twarzą, osobliwie płytkie i płaskodenne kratery (jak ślady wyładowań łukowych na metalicznej czaszy) oraz całkowity brak ciemnego obrysu nieoświetlonej części tarczy na dziennym niebie (widać wyłącznie jasny fragment, a nieoświetlony wlot tunelu pozostaje przejrzysty aż do chwili przecięcia wiązki słonecznej podczas zaćmienia).',
      '',
      '4. Względność czasu (dylatacja) oraz zorze polarne wychodzące spod Ziemi:',
      '- Perspektywa czasu zależy od położenia obserwatora względem gwiazdy Plancka: proces, który dla obserwatora daleko na zewnątrz jawiłby się jako błyskawiczna pulsacja częstotliwości pulsara, dla nas — zanurzonych wewnątrz głębokiego pola i spowolnienia czasu tego rdzenia — rozciąga się w spokojny, miesięczny cykl faz Księżyca.',
      '- Zorze polarne nie nadlatują jako gorący podmuch z zewnątrz, lecz wychodzą z Ziemi (spod płyty dysku): nadmiar ciśnienia rozładowuje się z gardzieli rdzenia pionowo w górę przez sześćdziesięciokilometrowe Otwarte Oko Północy oraz pierścień falowodu antarktycznego (co koresponduje z satelitarnymi pomiarami wypływu jonów i elektronów w górę nad biegunami oraz z wyładowaniami rejestrowanymi przez Unto Laine\'a kilkadziesiąt metrów nad mroźnym gruntem).',
      '',
      'Status punktu: zeznanie w toku — Autor zaznaczył, że w układzie działa więcej czynników i przedstawi dalszą część mechanizmu.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Protokół otwarty na dalsze czynniki zeznania (w razie potrzeby możemy też przygotować precyzyjne zapytanie warsztatowe do Magnetyka o rozkład grawitacji i ciśnień w tym tunelu).',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-08-dysze-lilith-selena-chlod-pelni-powiekszenie-ksiezyca-opaska-gruzu',
    numerKroku: 'Punkt 8',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Lilith i Selena jako dolne dysze pola, mroźny nawiew otwartego tunelu w pełni, trzykrotne powiększenie Księżyca nad horyzontem oraz opaska z gruzu blokująca żelazne jądro-pulsara',
    tresc: [
      'Dalsze cztery ogniwa mechanizmu podane przez Autora, zestawione z raportem z dysku o właściwościach polowych bizmutu oraz z materiałami z katalogu Iluzja księżycowa:',
      '',
      '1. Lilith i Selena jako dolne dysze, a nie osobne bryły:',
      '- Autor uściśla fizyczne rozumienie punktów Lilith i Selena: nie trzeba zakładać tam osobnych kamiennych ciał, ponieważ w układzie przepływowym pełnią one funkcję dwóch przeciwległych dolnych dysz (wlotowo-wylotowych gardzieli pod płytą dysku), współpracujących z górnymi zaworami Węzła Wstępującego i Węzła Zstępującego.',
      '',
      '2. Wyraźny chłód podczas pełni Księżyca jako skutek pełnego otwarcia tunelu z dołu:',
      '- Podczas pełni osiowy tunel po stronie nocnej otwiera się na pełną szerokość, przez co z dolnej, mroźnej strefy układu wypływa ku powierzchni odczuwalny chłód (wyciągający ciepło / dmuchający zimnem).',
      '- Autor zwraca uwagę na słabość obiegowego tłumaczenia podręcznikowego zrzucającego mroźne noce pełni wyłącznie na rzekomy brak chmur (skoro bezchmurne noce zdarzają się w każdej innej fazie, a samo rozpraszanie zachmurzenia w rytmie pełni również wymagałoby realnego czynnika fizycznego).',
      '',
      '3. Nawet trzykrotne powiększanie się tarczy Księżyca nad horyzontem (do około półtora stopnia):',
      '- W badaniach prowadzonych wcześniej przez Autora widoma tarcza Księżyca nisko nad horyzontem nie zmienia się o niezauważalny ułamek, lecz potrafi powiększyć się nawet trzykrotnie — z około pół stopnia wysoko na niebie do około półtora stopnia nad horyzontem.',
      '- W ujęciu obrazu jądra oglądanego przez zakrzywiony tunel i soczewkę polową odpowiada to realnemu powiększeniu optycznemu wiązki biegnącej stycznie przez brzegowy falowód nad dyskiem (zamiast spychania całego zjawiska do czysto psychologicznego złudzenia oczu).',
      '',
      '4. Opaska z gruzu asteroidowego pod żelaznym jądrem jako diamagnetyczny rygiel pulsara:',
      '- Mechaniczne rozwiązanie zagadki, dlaczego zapadnięte żelazne jądro (gwiazda Plancka) nie zapada się dalej ani nie ulega jednorazowemu rozprężeniu (odbiciu): jeżeli pod żelaznym jądrem unosi się pierścień z pokatastroficznego gruzu asteroidowego (odpowiadający w modelu i w raporcie materiałowym opasce bogatej w bizmut o domkniętej powłoce stu dwudziestu sześciu neutronów — najsilniejszy naturalny diamagnetyk niemieszający się z żelazem i sprężyście odpychający pole magnetyczne bez zewnętrznego prądu), to taka opaska odpycha żelazne jądro i rygluje je w pułapce.',
      '- Zablokowany przed zapadnięciem i przed odbiciem żelazny rdzeń nie wybucha jednorazowo, lecz wiruje stabilnie w tym diamagnetycznym łożysku jako trwały pulsar — potężne, stałe źródło energii napędzające cały układ.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Protokół otwarty — czekam na kolejne elementy układanki (zwłaszcza jak w tym zawieszeniu nad opaską z gruzu i żelaznym pulsarem pracuje i buja się sama misa Ziemi między dwoma torusami).',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-09-wenus-merkury-kulki-lapointa-cieplo-olbrzymow-ceres-mars-wykresy-wheelera',
    numerKroku: 'Punkt 9',
    dataEtykieta: '2026-12-22',
    rola: 'Zeznanie / Hipoteza',
    tytul: 'Wenus i Merkury, neutralne stalowe kulki między misami LaPointa, nadmiarowe ciepło Jowisza i Saturna, oś Gwiazdy Polarnej z przekaźnikami Ceres i Marsa oraz przeciwbieżne pola na wykresach Wheelera',
    tresc: [
      'Kolejne ogniwo zeznania Autora rozszerzające układ na planety wewnętrzne, gazowe olbrzymy i przekaźniki osiowe, poparte bezpośrednimi oględzinami części pierwszej filmu Davida LaPointa (od osiemnastej minuty czterdziestej piątej sekundy do dwudziestej czwartej minuty piętnastej sekundy) oraz analizą wykresów Kena Wheelera (strony czterdziesta trzecia, czterdziesta piąta, pięćdziesiąta pierwsza i dwusetna druga):',
      '',
      '1. Wenus i Merkury oraz doświadczenie Davida LaPointa z neutralnymi stalowymi kulkami między dwiema misami:',
      '- Bezpośrednie oględziny nagrania od dziewiętnastej minuty potwierdzają dokładnie wskazany przez Autora mechanizm: pomiędzy zawieszoną u góry czerwoną misą magnetyczną (biegun północny) a spoczywającą u dołu niebieską misą (biegun południowy) umieszczona jest cienka, przezroczysta płytka akrylowa, która w ogóle nie dotyka żadnej z mis. Na tę płytkę wrzucane są przez otwór w górnej misie zwykłe, nienamagnesowane, neutralne kulki stalowe (kolejno o średnicy pięciu, trzech oraz dwudziestu pięciu milimetrów).',
      '- Mimo że kulki nie mają własnego namagnesowania trwałego, ukształtowane pole obu mis wzbudza w każdej z nich odpowiedź polową działającą dwustronnie: pole mis trzyma wszystkie kulki w zwartym uwięzieniu wokół środka, a jednocześnie sprawia, że poszczególne kulki odpychają się od siebie na stały odstęp. W samej gardzieli pojedynczo dorzucane kulki drżą i same rozsuwają się bez zderzeń w regularne figury geometryczne — trójkąt, romb, pięciokąt, sześciokąt z rdzeniem środkowym i pełną siatkę plastra miodu (pokrywającą się po nałożeniu z obrazem wiązań w cząsteczce nanografenu z mikroskopu sił atomowych; mniejsze kulki mogą nawet zamieniać się miejscami, a sama figura geometryczna pozostaje nienaruszona).',
      '- Po rozsypaniu tych samych nienamagnesowanych stalowych kulek szerzej — w strefie równikowej wokół gardzieli między czerwoną a niebieską misą — kulki samorzutnie układają się we współśrodkowe pierścienie orbitalne wokół większej kulki centralnej, trzymając równy szyk i stałe odstępy (popchnięte palcem przesuwają sąsiadki sprężyście wzdłuż pierścienia i nie sklejają się ze sobą). Daje to prosty, widoczny na stole mechanizm utrzymywania Wenus i Merkurego w komorze wewnętrznej między naszym czerwonym i niebieskim torusem: przewodzące ciała niebieskie nie muszą spadać w nicości po korygowanych wielomianami elipsach, lecz siedzą w gniazdach ciśnienia wspólnego pola i wykreślają wokół drogi Słońca regularne figury rezonansowe (trójlistną pętlę Merkurego oraz pięciopłatkową złotą rozetę Wenus).',
      '',
      '2. Nadmiarowe ciepło Saturna i Jowisza ponad dopływ energii słonecznej:',
      '- Powtarzalne pomiary podczerwone z sond kosmicznych potwierdzają wskazany przez Autora fakt: zarówno Jowisz, jak i Saturn wypromieniowują w przestrzeń wyraźnie więcej ciepła, niż otrzymują ze światła Słońca (podobną nadwyżkę wykazuje również Neptun, a pomiary pola ciążenia Jowisza ujawniły w jego wnętrzu rozległe, ciężkie jądro zamiast czystej kuli wodoru).',
      '- W budowanym modelu potwierdza to, że wielkie planety w górnym kielichu nad gardzielą nie są biernymi kulami zimnego gazu podgrzewanymi jedynie z zewnątrz, lecz czynnymi węzłami obciążeniowymi układu z własną wewnętrzną przemianą i odgazowaniem ciężkiego rdzenia.',
      '',
      '3. Święta geometria nakierowana na Gwiazdę Polarną oraz Ceres i Mars jako właściwe przekaźniki energii:',
      '- Klasyczne wzorce świętej geometrii (sześcioramienne, ośmioramienne i dwunastoramienne gwiaździste rozety fal stojących powstające ze złożenia ośmiościanu sześciu końców osi oraz pętli węzłowych) zawsze wskazują na oś obrotu wycelowaną w Gwiazdę Polarną na szczycie wrzeciona nad Okiem Północy.',
      '- Autor wprowadza tu istotne rozróżnienie fizyczne: sama Gwiazda Polarna wyznacza geometryczny szczyt osi falowodu, natomiast roboczymi przekaźnikami energii spinającymi górne piętro olbrzymów i pas gruzu z dolną komorą wewnętrzną (Słońce, Wenus, Merkury, Ziemia) są Ceres oraz Mars.',
      '- W geometrii naszej sceny Dysk 3D znajduje to bezpośrednie odzwierciedlenie: Ceres (główne ciało w środku Pasa Planetoid, czyli pokatastroficznego pierścienia gruzu) spoczywa dokładnie w najwęższym przewężeniu górnej szyjki fioletowego wrzeciona pod Gwiazdą Polarną i obiega układ w cztery i sześć dziesiątych roku (w prostym stosunku cztery do jednego z cyklem Węzłów Księżycowych oraz dwa do jednego z cyklem dolnych dysz Lilith i Seleny), natomiast Mars krąży bezpośrednio pod tym przewężeniem na wejściu z szyjki wrzeciona nad turkusowy torus, wykonując podczas opozycji do Słońca najgłębsze ze wszystkich planet zbliżenia ku osi leja.',
      '',
      '4. Wykresy Kena Wheelera — przeciwbieżność pola magnetycznego i pola dielektrycznego:',
      '- Sprawdzone w oryginale wykresy Kena Wheelera potwierdzają spostrzeżenie Autora: pole magnetyczne i pole dielektryczne nie są tym samym strumieniem, lecz dwoma przeciwnymi kierunkami ruchu i napięcia tej samej matrycy (przeciwstawionymi sobie o sto osiemdziesiąt stopni względem zwrotu działania).',
      '- Pole dielektryczne (na wykresach Wheelera oznaczane strzałkami i spiralami dośrodkowymi) działa skupiająco i zasysająco: ściąga ośrodek wzdłuż poziomej płaszczyzny bezwładności oraz wąskiego leja osiowego trzydziestu sześciu stopni ku środkowi układu, zagęszczając potencjał w coraz mniejszej objętości. Z kolei pole magnetyczne (strzałki i spirale odśrodkowe) działa rozprężająco: wypycha i rozrzuca zmagazynowane napięcie na zewnątrz w kielichu siedemdziesięciu dwóch stopni oraz po obwodzie torusa, wytwarzając objętość przestrzenną.',
      '- W zamkniętym układzie związanym te dwa przeciwne ruchy układają się względem siebie jak poziomy dysk bezwładności przecięty pionową parą podwójnych hiperbol: wzajemny napór dośrodkowego ssania dielektrycznego i odśrodkowego rozpychania magnetycznego wprawia środek układu w stałą precesję (żyroskopowe bujanie pod kątem dwudziestu jeden i jednej czwartej stopnia) oraz tworzy stabilne kieszenie ciśnienia, w których — jak stalowe kulki między misami LaPointa — utrzymują swój szyk planety i przekaźniki energii.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'Jak w Twoim ujęciu biegnie kierunek przekazywania energii przez parę Ceres i Mars: czy ściągają one energię z górnego kielicha (Jowisza, Saturna i osi Gwiazdy Polarnej) w dół do Słońca i komory Ziemi, czy odwrotnie — odprowadzają w górę nadmiar wyrzucany przez dolny pulsar i Słońce?',
      'Czy Wenus i Merkury pełnią przy monopolu Słońca rolę dwóch mniejszych, neutralnych stabilizatorów pola (jak stalowe kulki w pierścieniu wokół głównego ogniska u LaPointa), czy również mają własny udział w przełączaniu pętli energii?',
    ],
    czyBazowy: true,
  },
  {
    id: 'protokol-10-wnioski-poboczne-misy-skorupa-klepsydry-czarny-kosmos-ozonosfera-neutron',
    numerKroku: 'Punkt 10',
    dataEtykieta: '2026-12-23',
    rola: 'Wniosek roboczy',
    tytul: 'Wnioski z badania pobocznego: błąd pojęciowy „gazu, plazmy i próżni”, pulsar w kleszczach przepołowionej skorupy (układ klepsydry), wtórne prądnice planet, czerń kosmosu i granica dnia na ozonosferze',
    tresc: [
      'Zapis ustaleń wypracowanych w bocznym wątku badawczym (pełna notatka źródłowa zapisana w katalogu głównym projektu jako plik Notatka-Wnioski-Poboczne-Matryca-Misy-LaPointa-Czarny-Kosmos-i-Ozonosfera.md):',
      '',
      '1. Rozbiór żargonu wokół „stanu gazowego”, „plazmy”, „próżni” oraz „obojętnego neutronu”:',
      '- Powietrze nie wypełnia pokoju gęstą materią: same drobiny azotu, tlenu i argonu zajmują poniżej dwóch dziesiątych procenta objętości, a ponad dziewięćdziesiąt dziewięć i osiem dziesiątych procenta stanowi sama przestrzeń (matryca), w której pływa ta rzadka zawiesina uwolniona spod ciśnienia. Podobnie „plazma” (jak piorun czy łuk elektryczny, który gaśnie i znika bez śladu w chwili odcięcia napięcia) nie jest czwartym stanem trwałej substancji, lecz procesem wyładowania i napięcia w ośrodku. Nazywanie tej samej przestrzeni kosmicznej raz „próżnią” (nicością o mierzalnym oporze falowym około trzystu siedemdziesięciu siedmiu omów), a raz „plazmą w dziewięćdziesięciu dziewięciu procentach” jest wewnętrznie sprzeczną żonglerką słowną.',
      '- Nie istnieje też martwa „obojętna materia” wyjęta spod praw elektromagnetyzmu: wolny neutron poza atomem rozpada się po niespełna piętnastu minutach na dodatni proton i ujemny elektron, a jeszcze przed rozpadem posiada własny moment magnetyczny. Każda „obojętna” bryła jest ciasnym splotem obu przeciwnych skrętów pola elektryczno-magnetycznego, dlatego grawitacja na nią działa, a jej masę waży się siłą cewki z prądem i magnesu.',
      '',
      '2. Warunek fizyczny mis LaPointa wokół pulsara, hipoteza przepołowionej skorupy Pustej Gwiazdy (klepsydra) oraz wstęgi prądowe planet:',
      '- Przegląd obliczeniowy potwierdził powtarzalność samych doświadczeń Davida LaPointa, ale wykazał ważny warunek konstrukcyjny: sam samotny, goły dipol w środku pustej przestrzeni nie wytworzy pola misowego ani bocznych rowków dla kulek, ponieważ pole od samotnego środka tylko gładko słabnie. Kształt dwóch mis z pierścieniem dławiącym i równikowymi gniazdami orbitalnymi wymaga zewnętrznego ograniczenia wnęki oraz równikowej płaszczyzny równowagi.',
      '- W luźnej hipotezie roboczej Autora warunek ten spełnia wprost przepołowiona skorupa dawnej Pustej Gwiazdy: przed rozpadem kulista powłoka z warstwą diamagnetycznego bizmutu i dwoma otworami biegunowymi odpychała centralny rdzeń ze wszystkich stron do środka. Po rozcięciu powłoki wzdłuż równika na dwie półmiski zwrócone wypukłymi dnami do siebie (układ klepsydry, z żelaznym pulsarem zaryglowanym między dnami obu półmisek oraz pasem gruzu wokół talii), górna wklęsła półmiska otwiera się ku niebu — co jednocześnie daje dwie fizyczne czasze z otworami wokół pulsara i zachowuje bez wywracania na lewą stronę kolejność warstw Ziemi z Punktu 2 (granit na wierzchu od wklęsłej strony, niżej bazalt, oliwin i gęste dno nad pulsarem, bez kamiennego sufitu nad głową).',
      '- Jednocześnie elektrodynamika pulsarów potwierdza, że przewodząca planeta lub planetoida krążąca w wirującym polu pulsara sama staje się wtórną prądnicą jednobiegunową i wypuszcza dwie stałe wstęgi prądu o natężeniu porównywalnym z prądem samego pulsara, zdolne zwierać się z jego rdzeniem i przełączać jego pracę — co mocno podpiera rolę Ceres, Marsa, Wenus i Merkurego jako przekaźników energii.',
      '',
      '3. Czerń kosmosu, skręcone włókna światła, „głucha bariera” oraz świecenie dnia od ozonosfery w dół:',
      '- W rurze po wypompowaniu zawiesiny gazowej mocny promień lasera widziany z boku jest ciemny, a zapala się dopiero po wpuszczeniu gazu (np. argonu). Ostre, nierozmyte obrazy odległych gwiazd i galaktyk na smoliście czarnym tle wskazują, że światło biegnie przez przestrzeń i granicę horyzontu w ciasno skręconych włóknach polowych (jak w światłowodach, bez rozlewania energii na boki).',
      '- Twierdzenie o „głuchej próżni” przeczy rejestrowanym w kosmosie falom uderzeniowym, częstotliwościom pulsarów, drganiom akustycznym Słońca i planet oraz geometrycznym figurom cymatycznym (jak sześciokąt na biegunie Saturna), które wymagają ciągłego, sprężystego ośrodka.',
      '- Powyżej ozonosfery (mimo obecności mezosfery, jonosfery, pełnego blasku Słońca i wysokiego napięcia) naoczne obserwacje ze stratosfery pokazują czarne niebo w południe, natomiast od warstwy ozonu w dół cała powłoka powietrza (z ozonem i blisko jednym procentem argonu) rozświetla się objętościowo, dając jasny dzień nawet pod wielowarstwowymi chmurami całkowicie zasłaniającymi Słońce. Porównanie biernego wielokrotnego rozpraszania ze wzbudzeniem elektryczno-jarzeniowym dolnej atmosfery (widmo na pryzmacie oraz zachowanie napięcia w nocy i podczas zaćmienia) pozostaje otwartym testem pomiarowym.',
    ].join('\n'),
    pytaniaPomocnicze: [
      'W wariancie dwóch półmisek skorupy w układzie klepsydry (nasza wklęsła półmiska otwarta w górę, żelazny pulsar pod jej dnem i druga półmiska pod nim): czy dzisiejsze Słońce nad naszą półmiską traktujemy jako wyrzuconą w górne ognisko część dawnego centralnego rdzenia?',
      'Czekamy na surowe dane z zewnętrznego raportu o widmie na pryzmacie, argonie i granicy jasności na ozonosferze, aby skonfrontować je z hipotezą jarzeniową dnia.',
    ],
    czyBazowy: true,
  },
];

const ZBIOR_ID_BAZOWYCH = new Set(WPISY_BAZOWE_PROTOKOLU.map((w) => w.id));

function wczytajUsunieteBazowe(): Set<string> {
  try {
    const surowe = localStorage.getItem(KLUCZ_USUNIETYCH_WPISOW_BAZOWYCH_PROTOKOLU);
    if (!surowe) return new Set();
    const sparsowane = JSON.parse(surowe);
    if (!Array.isArray(sparsowane)) return new Set();
    return new Set(sparsowane.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

function zapiszUsunieteBazowe(zbior: Set<string>): void {
  try {
    localStorage.setItem(
      KLUCZ_USUNIETYCH_WPISOW_BAZOWYCH_PROTOKOLU,
      JSON.stringify(Array.from(zbior))
    );
  } catch {
    // Ignorujemy błąd zapisu w trybie prywatnym
  }
}

function formatujBiezacaDate(): string {
  const teraz = new Date();
  const r = teraz.getFullYear();
  const m = String(teraz.getMonth() + 1).padStart(2, '0');
  const d = String(teraz.getDate()).padStart(2, '0');
  const gg = String(teraz.getHours()).padStart(2, '0');
  const mm = String(teraz.getMinutes()).padStart(2, '0');
  return `${r}-${m}-${d} ${gg}:${mm}`;
}

function wstawBrakujaceWpisyBazowe(
  istniejace: WpisProtokoluHipotetycznego[],
  brakujace: WpisProtokoluHipotetycznego[]
): WpisProtokoluHipotetycznego[] {
  // Wstawiamy brakujące wpisy bazowe z zachowaniem ich kolejności względem istniejących kotwic bazowych
  const wynik = [...istniejace];
  for (const nowy of brakujace) {
    const indeksWzorca = WPISY_BAZOWE_PROTOKOLU.findIndex((w) => w.id === nowy.id);
    let pozycjaWstawienia = -1;

    for (let j = indeksWzorca + 1; j < WPISY_BAZOWE_PROTOKOLU.length; j++) {
      const kotwica = wynik.findIndex((w) => w.id === WPISY_BAZOWE_PROTOKOLU[j].id);
      if (kotwica !== -1) {
        pozycjaWstawienia = kotwica;
        break;
      }
    }

    if (pozycjaWstawienia === -1) {
      for (let j = indeksWzorca - 1; j >= 0; j--) {
        const kotwica = wynik.findIndex((w) => w.id === WPISY_BAZOWE_PROTOKOLU[j].id);
        if (kotwica !== -1) {
          pozycjaWstawienia = kotwica + 1;
          break;
        }
      }
    }

    if (pozycjaWstawienia === -1) {
      pozycjaWstawienia = 0;
    }

    wynik.splice(pozycjaWstawienia, 0, nowy);
  }
  return wynik;
}

function wczytajWpisyProtokolu(): WpisProtokoluHipotetycznego[] {
  const usuniete = wczytajUsunieteBazowe();
  const aktywneBazowe = WPISY_BAZOWE_PROTOKOLU.filter((w) => !usuniete.has(w.id));
  const mapaBazowych = new Map(WPISY_BAZOWE_PROTOKOLU.map((w) => [w.id, w]));

  try {
    const surowe = localStorage.getItem(KLUCZ_PROTOKOLU_HIPOTEZ);
    if (!surowe) return aktywneBazowe;
    const sparsowane = JSON.parse(surowe);
    if (!Array.isArray(sparsowane)) return aktywneBazowe;

    const poprawne = sparsowane
      .filter(
        (el): el is WpisProtokoluHipotetycznego =>
          Boolean(el) &&
          typeof el.id === 'string' &&
          typeof el.tytul === 'string' &&
          typeof el.tresc === 'string' &&
          !usuniete.has(el.id)
      )
      .map((el) => {
        const wzorzec = mapaBazowych.get(el.id);
        if (wzorzec && !el.edytowanyRecznie) {
          return wzorzec;
        }
        return el;
      });

    if (poprawne.length === 0) return aktywneBazowe;

    const istniejaceId = new Set(poprawne.map((w) => w.id));
    const brakujaceBazowe = aktywneBazowe.filter((w) => !istniejaceId.has(w.id));
    if (brakujaceBazowe.length === 0) return poprawne;

    return wstawBrakujaceWpisyBazowe(poprawne, brakujaceBazowe);
  } catch {
    return aktywneBazowe;
  }
}

export const SekcjaProtokoluHipotetycznego: React.FC = () => {
  const [wpisy, setWpisy] = useState<WpisProtokoluHipotetycznego[]>(() =>
    wczytajWpisyProtokolu()
  );
  const [czyDodawanie, setCzyDodawanie] = useState<boolean>(false);
  const [nowyNumerKroku, setNowyNumerKroku] = useState<string>('Dopisek');
  const [nowaRola, setNowaRola] = useState<RolaWpisuProtokolu>('Zeznanie / Hipoteza');
  const [nowyTytul, setNowyTytul] = useState<string>('');
  const [nowaTresc, setNowaTresc] = useState<string>('');

  const [edytowaneId, setEdytowaneId] = useState<string | null>(null);
  const [edytowanyNumer, setEdytowanyNumer] = useState<string>('');
  const [edytowanaRola, setEdytowanaRola] =
    useState<RolaWpisuProtokolu>('Zeznanie / Hipoteza');
  const [edytowanyTytul, setEdytowanyTytul] = useState<string>('');
  const [edytowanaTresc, setEdytowanaTresc] = useState<string>('');
  const [skopiowano, setSkopiowano] = useState<boolean>(false);
  const [podgladObrazu, setPodgladObrazu] = useState<ObrazProtokolu | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(KLUCZ_PROTOKOLU_HIPOTEZ, JSON.stringify(wpisy));
    } catch {
      // Ignorujemy błąd zapisu w trybie prywatnym
    }
  }, [wpisy]);

  useEffect(() => {
    return subscribeRemoteWorkspacePatch((szczegoly) => {
      if (
        szczegoly.clear ||
        (szczegoly.patch &&
          (KLUCZ_PROTOKOLU_HIPOTEZ in szczegoly.patch ||
            KLUCZ_USUNIETYCH_WPISOW_BAZOWYCH_PROTOKOLU in szczegoly.patch))
      ) {
        setWpisy(wczytajWpisyProtokolu());
      }
    });
  }, []);

  const dodajWpisReczny = () => {
    if (!nowyTytul.trim() || !nowaTresc.trim()) return;
    const utworzony: WpisProtokoluHipotetycznego = {
      id: `dopisek-${Date.now()}`,
      numerKroku: nowyNumerKroku.trim() || 'Dopisek',
      dataEtykieta: formatujBiezacaDate(),
      rola: nowaRola,
      tytul: nowyTytul.trim(),
      tresc: nowaTresc.trim(),
    };
    setWpisy((poprz) => [...poprz, utworzony]);
    setNowyNumerKroku('Dopisek');
    setNowyTytul('');
    setNowaTresc('');
    setCzyDodawanie(false);
  };

  const rozpocznijEdycje = (wpis: WpisProtokoluHipotetycznego) => {
    setEdytowaneId(wpis.id);
    setEdytowanyNumer(wpis.numerKroku);
    setEdytowanaRola(wpis.rola);
    setEdytowanyTytul(wpis.tytul);
    setEdytowanaTresc(wpis.tresc);
  };

  const zapiszEdycje = () => {
    if (!edytowaneId || !edytowanyTytul.trim() || !edytowanaTresc.trim()) return;
    setWpisy((poprz) =>
      poprz.map((el) =>
        el.id === edytowaneId
          ? {
              ...el,
              numerKroku: edytowanyNumer.trim() || el.numerKroku,
              rola: edytowanaRola,
              tytul: edytowanyTytul.trim(),
              tresc: edytowanaTresc.trim(),
              edytowanyRecznie: true,
            }
          : el
      )
    );
    setEdytowaneId(null);
  };

  const usunWpis = (id: string) => {
    if (ZBIOR_ID_BAZOWYCH.has(id)) {
      const usuniete = wczytajUsunieteBazowe();
      usuniete.add(id);
      zapiszUsunieteBazowe(usuniete);
    }
    setWpisy((poprz) => poprz.filter((el) => el.id !== id));
    if (edytowaneId === id) setEdytowaneId(null);
  };

  const przywrocPunktyBazowe = () => {
    zapiszUsunieteBazowe(new Set());
    setWpisy((poprz) => {
      const istniejace = new Set(poprz.map((w) => w.id));
      const brakujace = WPISY_BAZOWE_PROTOKOLU.filter((w) => !istniejace.has(w.id));
      return brakujace.length > 0 ? wstawBrakujaceWpisyBazowe(poprz, brakujace) : poprz;
    });
  };

  const zbudujTekstProtokolu = () => {
    const linie = [
      '# Nowy Dziennik — Protokół Hipotez (Model Ziemi)',
      `Wygenerowano: ${formatujBiezacaDate()}`,
      '',
    ];
    for (const wpis of wpisy) {
      linie.push(`## [${wpis.numerKroku}] (${wpis.rola} · ${wpis.dataEtykieta}) ${wpis.tytul}`);
      linie.push('');
      linie.push(wpis.tresc);
      if (wpis.pytaniaPomocnicze && wpis.pytaniaPomocnicze.length > 0) {
        linie.push('');
        linie.push('Pytania doprecyzowujące:');
        for (const pytanie of wpis.pytaniaPomocnicze) {
          linie.push(`- ${pytanie}`);
        }
      }
      if (wpis.obrazy && wpis.obrazy.length > 0) {
        linie.push('');
        for (const obr of wpis.obrazy) {
          linie.push(`- Załączony obraz (${obr.zrodlo}): ${obr.podpis}`);
        }
      }
      linie.push('');
    }
    return linie.join('\n');
  };

  const kopiujProtokol = async () => {
    const tresc = zbudujTekstProtokolu();
    try {
      await navigator.clipboard.writeText(tresc);
      setSkopiowano(true);
      window.setTimeout(() => setSkopiowano(false), 2000);
    } catch {
      // Brak dostępu do schowka
    }
  };

  const pobierzProtokolMd = () => {
    const tresc = zbudujTekstProtokolu();
    const plik = new Blob([tresc], { type: 'text/markdown;charset=utf-8' });
    const adres = URL.createObjectURL(plik);
    const link = document.createElement('a');
    link.href = adres;
    link.download = 'protokol-hipotez.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(adres), 1000);
  };

  return (
    <div className="space-y-4">
      <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-emerald-300 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-slate-100 m-0">
              Nowy Dziennik — Protokół Hipotez (od początku, krok po kroku)
            </h2>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed m-0">
            Czysty protokół prowadzony w formule przesłuchania: wysłuchujemy całej wersji zdarzeń
            do końca bez przerywania, zapisujemy na bieżąco każdy krok i pytania doprecyzowujące,
            a końcową ocenę spójności całej układanki robimy dopiero po zamknięciu zeznań.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCzyDodawanie((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/60 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Dopisz punkt ręcznie</span>
          </button>

          <button
            type="button"
            onClick={kopiujProtokol}
            className="px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {skopiowano ? (
              <Check className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{skopiowano ? 'Skopiowano' : 'Kopiuj protokół'}</span>
          </button>

          <button
            type="button"
            onClick={pobierzProtokolMd}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-emerald-300" />
            <span>Pobierz .md</span>
          </button>

          <button
            type="button"
            onClick={przywrocPunktyBazowe}
            title="Przywróć brakujące punkty bazowe protokołu"
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {czyDodawanie && (
        <div className="p-4 rounded-xl bg-slate-900/95 border border-emerald-400/50 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-200">
              Dopisz nowy punkt na końcu protokołu
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={nowyNumerKroku}
                onChange={(e) => setNowyNumerKroku(e.target.value)}
                placeholder="Numer kroku (np. Punkt 2)"
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 w-32 focus:outline-none focus:border-emerald-400"
              />
              <select
                value={nowaRola}
                onChange={(e) => setNowaRola(e.target.value as RolaWpisuProtokolu)}
                className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-emerald-400"
              >
                {ROLE_PROTOKOLU.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            value={nowyTytul}
            onChange={(e) => setNowyTytul(e.target.value)}
            placeholder="Krótki tytuł punktu zeznania lub pytania..."
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-400"
          />

          <textarea
            rows={4}
            value={nowaTresc}
            onChange={(e) => setNowaTresc(e.target.value)}
            placeholder="Zapisz prostymi słowami kolejny element mechanizmu..."
            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-400 leading-relaxed resize-y"
          />

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setCzyDodawanie(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Anuluj
            </button>
            <button
              type="button"
              onClick={dodajWpisReczny}
              disabled={!nowyTytul.trim() || !nowaTresc.trim()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/35 disabled:opacity-40 border border-emerald-400/70 text-emerald-100 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Zapisz w protokole</span>
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {wpisy.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
            Protokół jest pusty. Możesz dopisać punkt ręcznie albo przywrócić punkty bazowe.
          </div>
        ) : (
          wpisy.map((wpis) => {
            const czyEdytowany = edytowaneId === wpis.id;
            return (
              <div
                key={wpis.id}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 transition-colors space-y-2.5"
              >
                {czyEdytowany ? (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={edytowanyNumer}
                          onChange={(e) => setEdytowanyNumer(e.target.value)}
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-emerald-200 w-28"
                        />
                        <select
                          value={edytowanaRola}
                          onChange={(e) =>
                            setEdytowanaRola(e.target.value as RolaWpisuProtokolu)
                          }
                          className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
                        >
                          {ROLE_PROTOKOLU.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEdytowaneId(null)}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer flex items-center gap-1"
                        >
                          <X className="w-3 h-3" />
                          <span>Anuluj</span>
                        </button>
                        <button
                          type="button"
                          onClick={zapiszEdycje}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-xs font-semibold cursor-pointer flex items-center gap-1"
                        >
                          <Save className="w-3 h-3" />
                          <span>Zapisz</span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={edytowanyTytul}
                      onChange={(e) => setEdytowanyTytul(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white"
                    />
                    <textarea
                      rows={4}
                      value={edytowanaTresc}
                      onChange={(e) => setEdytowanaTresc(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 leading-relaxed resize-y"
                    />
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/45 text-[10px] font-bold text-emerald-200">
                          {wpis.numerKroku}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border ${STYL_PLAKIETKI_ROLI[wpis.rola]}`}
                        >
                          {wpis.rola}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {wpis.dataEtykieta}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => rozpocznijEdycje(wpis)}
                          title="Edytuj punkt protokołu"
                          className="p-1 rounded-md text-slate-400 hover:text-sky-300 hover:bg-slate-900 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => usunWpis(wpis.id)}
                          title="Usuń punkt protokołu"
                          className="p-1 rounded-md text-slate-400 hover:text-rose-300 hover:bg-slate-900 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-sm font-bold text-slate-100 m-0">{wpis.tytul}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line m-0">
                      {wpis.tresc}
                    </p>

                    {wpis.obrazy && wpis.obrazy.length > 0 && (
                      <div className="grid grid-cols-1 gap-3 pt-2">
                        {wpis.obrazy.map((obr) => (
                          <figure
                            key={obr.zrodlo}
                            className="m-0 rounded-lg overflow-hidden border border-slate-800 bg-slate-900/70 flex flex-col"
                          >
                            <button
                              type="button"
                              onClick={() => setPodgladObrazu(obr)}
                              title="Kliknij, aby powiększyć obraz na cały ekran"
                              className="block w-full bg-black cursor-zoom-in p-0 border-0 overflow-hidden group"
                            >
                              <img
                                src={obr.zrodlo}
                                alt={obr.podpis}
                                loading="lazy"
                                className="w-full max-h-72 object-contain bg-black group-hover:scale-[1.01] transition-transform"
                              />
                            </button>
                            <figcaption className="px-3 py-2 text-[11px] text-slate-300 leading-snug border-t border-slate-800">
                              {obr.podpis}
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}

                    {wpis.pytaniaPomocnicze && wpis.pytaniaPomocnicze.length > 0 && (
                      <div className="mt-2 p-2.5 rounded-lg bg-amber-950/25 border border-amber-500/35 space-y-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                          Otwarte pytania do tego punktu
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-amber-100/90 m-0">
                          {wpis.pytaniaPomocnicze.map((pytanie, idx) => (
                            <li key={idx}>{pytanie}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {podgladObrazu && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPodgladObrazu(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-6xl w-full max-h-[92vh] rounded-xl bg-slate-950 border border-slate-700 overflow-hidden flex flex-col shadow-2xl"
          >
            <div className="px-4 py-2.5 border-b border-slate-800 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-200 font-semibold leading-snug">
                {podgladObrazu.podpis}
              </span>
              <button
                type="button"
                onClick={() => setPodgladObrazu(null)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>Zamknij</span>
              </button>
            </div>
            <div className="p-2 bg-black overflow-auto flex items-center justify-center">
              <img
                src={podgladObrazu.zrodlo}
                alt={podgladObrazu.podpis}
                className="max-w-full max-h-[80vh] object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
