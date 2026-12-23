
const english = {
  "Data de início": "Start date", "Data de fim": "End date",
  "Hora de início": "Start time", "Hora de fim": "End time",
  "Calendário de início": "Start calendar", "Calendário de fim": "End calendar",
  "Mês anterior": "Previous month", "Próximo mês": "Next month",
  "DD/MM/AAAA": "MM/DD/YYYY",
  "Janela fora do período disponível.": "Time window outside the available period.",
  "Citi Bike em NYC · V2": "Citi Bike in NYC · V2",
"Trajetos estimados":"Estimated routes",
"Em movimento sem rota no mapa: {n}":"Moving trips without a mapped route: {n}",
"Mapa da cidade de Nova York com estações e viagens de bicicleta.":"Map of New York City showing stations and bike trips.",
"As estações aparecem nas coordenadas da base. O simulador prefere trajetos curtos com menos conversões nas ruas e ciclovias. As posições entre as estações são estimadas. Em viagens que retornam à mesma estação, o ponto permanece ali.":"Stations appear at the coordinates in the dataset. The simulator favours short routes with fewer turns on streets and cycleways. Its positions between stations are estimated. When a trip ends at its starting station, the dot stays there.",
"A cartografia do OpenStreetMap é de dezembro de 2026 e pode diferir da malha existente na data das viagens.":"The OpenStreetMap street map dates from December 2026 and may differ from the network in place at the time of the trips.",
"O ponto aparece ou desaparece no cruzamento da rota estimada com a margem. Se a rede disponível não permitir traçar a viagem, ela continua na contagem e o painel indica quantas estão sem rota.":"A dot appears or disappears where its estimated route meets the shoreline. If the network cannot provide a path, the trip is still counted and the panel shows how many moving trips have no route.",
  "Citi Bike em NYC": "Citi Bike in NYC",
  "Ilustração do fluxo de bicicletas pela cidade de Nova York.": "A visual guide to bike trips on the city of New York.",
  "Importar CSV": "Import CSV",
  "Reprodução das viagens": "Trip playback",
  "Ampliar a visualização": "Expand map",
  "Fechar visualização ampliada": "Exit expanded view",
  "Escala do mapa": "Map scale",
  "Aproximar": "Zoom in",
  "Afastar": "Zoom out",
  "Enquadrar a cidade inteira": "Fit the whole city",
  "Use mais e menos para ajustar a escala. Com o mapa ampliado, arraste ou use as setas para mover a vista. A tecla zero volta à cidade inteira.": "Use plus and minus to zoom. When zoomed in, drag the map or use the arrow keys to pan. Press zero to show the whole city.",
  "Norte para cima": "North is up",
  "Estações": "Stations",
  "Destaques de estações": "Station highlights",
  "Estações usadas na janela": "Stations used in the time window",
  "3 estações com maior movimento": "3 busiest stations",
  "Parques": "Parks",
  "Cores por usuário e bicicleta": "Colors by rider and bike type",
  "Reproduzir": "Play",
  "Pausar": "Pause",
  "Limpar mapa": "Clear map",
  "Limpar mapa e voltar ao início da janela": "Clear the map and return to the start of the time window",
  "Velocidade": "Speed",
  "Velocidade da animação": "Playback speed",
  "Instante da simulação": "Simulation time",
  "Janela de tempo": "Time window",
  "Período disponível": "Available period",
  "Início": "Start",
  "Fim": "End",
  "Aplicar janela": "Apply time window",
  "Janela aplicada": "Time window applied",
  "Viagens": "Trips",
  "Viagens em NYC por categoria": "Trips in NYC by category",
  "Categoria": "Category",
  "Total no intervalo": "Total in window",
  "Em movimento agora": "In motion now",
  "Incluir entradas e saídas": "Include inbound and outbound trips",
  "Viagens com início e fim dentro da janela": "Trips that start and end within the time window",
  "Base em uso": "Dataset",
  "Dados sintéticos": "Synthetic data",
  "Painéis do simulador": "Simulator panels",
  "Como funciona": "How it works",
  "Resumo do CSV": "CSV summary",
  "Créditos do simulador": "Simulator credits",
  "Departamento de Estatística · IME-USP": "Department of Statistics · IME-USP",
  "Apoio: ChatGPT": "Support: ChatGPT",
  "Estações na cidade de Nova York": "Stations on the city of New York",
  "Fechar": "Close",
  "Lista de estações": "Station list",
  "Cadastro de referência": "Reference station list",
  "Estações do CSV": "Stations in the CSV",
  "Localizar estação": "Find a station",
  "Nome ou código": "Name or code",
  "Baixar lista CSV": "Download station list as CSV",
  "Código": "Code",
  "Anterior": "Previous",
  "Próxima": "Next",
  "Trajetos no mapa": "Trips on the map",
  "Cada ponto luminoso representa uma viagem de bicicleta. Quando a retirada e a devolução acontecem em NYC, o ponto aparece na estação de origem e desaparece na estação de destino, nos horários registrados no CSV. A cor combina o tipo de usuário (casual ou membro) com o tipo de bicicleta (clássica ou elétrica). O cinza indica que falta uma dessas informações.": "Each glowing dot represents one bike trip. For trips within NYC, the dot appears at the pickup station and disappears at the return station at the times recorded in the CSV. Its color shows the rider type (casual or member) and bike type (classic or electric). Gray indicates that one or both are unknown.",
  "Ruas e parques": "Streets and parks",
  "Contagem das viagens": "How trips are counted",
  "Por padrão,": "By default,",
  "conta cada viagem que teve algum trecho em NYC durante a janela. Marque": "counts each trip that spent any time in NYC during the selected window. Select",
  "para contar apenas viagens cuja retirada e devolução ocorreram no período, inclusive nos horários exatos de início e fim. Para entradas e saídas, valem os horários registrados no CSV.": "to count only trips whose pickup and return both fall within the window, including its start and end times. Inbound and outbound trips use the pickup and return times recorded in the CSV.",
  "conta as bicicletas que circulam em NYC no instante indicado. Com esse filtro marcado, o mapa começa vazio. As partidas no horário inicial aparecem assim que o relógio avança.": "counts bikes moving in NYC at the time shown. With this filter selected, the map starts empty. Trips that start exactly at the beginning of the window appear as soon as the clock advances.",
  "Entradas e saídas": "Inbound and outbound trips",
  "Com": "With",
  "marcado, a animação também mostra viagens com uma estação em NYC e outra fora da cidade. Quem chega aparece na margem e segue até a estação de devolução. Quem sai parte da estação de retirada e desaparece na margem. Para estimar o tempo em NYC, o simulador usa a proporção da linha reta entre as estações que vai da estação interna até a margem.": "selected, the animation also shows trips with one station on Manhattan and one outside it. Inbound bikes appear at the shoreline and travel to their return station. Outbound bikes leave their pickup station and disappear at the shoreline. The simulator estimates time in NYC using the fraction of the straight line between the stations that lies between the Manhattan station and the shoreline.",
  "Dados e estações": "Data and stations",
  "Em": "Under",
  ", escolha o arquivo de viagens. O simulador lê os dados no navegador e usa as coordenadas registradas no arquivo para identificar as estações da cidade de Nova York. O cadastro abrange NYC, sem Jersey City e Hoboken. Em": ", select your trip file. The simulator reads the data in your browser and uses the coordinates in the file to identify stations on the city of New York. The catalog covers NYC, excluding Jersey City and Hoboken. Under",
  ", você pode consultar o cadastro de referência ou as estações identificadas no seu CSV.": ", you can browse the reference station list or the stations identified in your CSV.",
  "Carregar dados sintéticos": "Load synthetic data",
  "Controles da simulação": "Simulation controls",
  "Janela de tempo:": "Time window:",
  "Somente viagens internas": "Within-city trips only",
  "Duração da viagem": "Trip duration",
  "Nenhuma viagem em NYC durante o período escolhido.": "No trips in NYC during the selected period.",
  "Todas as viagens": "All trips",
  "Até 90 minutos": "Up to 90 minutes",
  "Até 120 minutos": "Up to 120 minutes",
  "Leitura do arquivo": "Import details",
  "Estatísticas por categoria": "Statistics by category",
  "Duração da viagem e distância retangular por categoria": "Trip duration and Manhattan distance by category",
  "Percentual das viagens incluídas no resumo": "Percentage of trips included in the summary",
  "% de viagens": "% of trips",
  "Duração mediana (min)": "Median duration (min)",
  "Distância retangular entre os pontos de retirada e devolução": "Manhattan distance between pickup and return locations",
  "Deslocamento mediano (km)": "Median displacement (km)",
  "Percentual da categoria com distância direta de até 10 metros entre os pontos de GPS": "Percentage of trips in the category with a straight-line distance of 10 meters or less between GPS locations",
  "Deslocamento zero (%)": "Zero displacement (%)",
  "Estações de maior movimento": "Busiest stations",
  "Nenhuma estação com movimento no período.": "No station activity during this period.",
  "Posição": "Rank",
  "Estação": "Station",
  "Movimento": "Total activity",
  "Chegando de (estações)": "Arrivals (origin stations)",
  "Saindo para (estações)": "Departures (destination stations)",
  "Auto-viagens": "Round trips",
  "Selecione um arquivo em Importar CSV para ver o resumo das viagens.": "Select a file under Import CSV to see the trip summary.",
  "Idioma": "Language",
  "Casual · clássica": "Casual · classic",
  "Casual · elétrica": "Casual · electric",
  "Membro · clássica": "Member · classic",
  "Membro · elétrica": "Member · electric",
  "Categoria incompleta": "Unknown category",
  "Dados sintéticos · Use Importar CSV para analisar seu arquivo.": "Synthetic data · Select Import CSV to analyze your own file.",
  "Incluídas": "Included",
  "Excluídas": "Excluded",
  "% excluído": "% excluded",
  "Nenhuma viagem disponível em NYC com o filtro atual.": "No trips are available in NYC with the current filter.",
  "O fim da janela precisa ser posterior ao início.": "The end of the time window must be later than the start.",
  "Nenhuma viagem atende aos filtros nesta janela.": "No trips match the filters in this time window.",
  "Há um campo entre aspas que ficou aberto no CSV.": "A quoted field in the CSV is missing its closing quote.",
  "O CSV precisa dos horários de retirada e devolução.": "The CSV must include pickup and return times.",
  "Não há uma rua conectada até a estação.": "No connected street leads to this station.",
  "Estação externa A (exemplo)": "Outside-city station A (example)",
  "Estação externa B (exemplo)": "Outside-city station B (example)",
  "NOVA JERSEY": "NEW JERSEY",
  "Entrada estimada às {time}": "Estimated entry at {time}",
  "Saída estimada às {time}": "Estimated exit at {time}",
  "{rank}º · {station}": "#{rank} · {station}",
  "Lendo {file}…": "Reading {file}…",
  "Lendo {file} · {count} viagens": "Reading {file} · {count} trips",
  "Resumo do CSV · Lendo…": "CSV summary · Reading…",
  "Nenhuma viagem com horários válidos foi encontrada. Confira o CSV.": "No trips with valid timestamps were found. Check the CSV.",
  "Viagens na base: {internal} internas, {inbound} entradas e {outbound} saídas.": "Trips in the dataset: {internal} within NYC, {inbound} inbound, and {outbound} outbound.",
  "Com as duas estações fora da cidade: {count}.": "Both stations outside NYC: {count}.",
  "Sem estação ou coordenadas verificáveis: {count}.": "Missing or unverifiable station or coordinates: {count}.",
  "Com horários inválidos: {count}.": "Invalid timestamps: {count}.",
  "Exibidas em cinza por categoria incompleta: {count}.": "Shown in gray because the category is unknown: {count}.",
  "Página {page} de {total}": "Page {page} of {total}",
  "{page} de {total}": "{page} of {total}",
  "Nenhuma estação encontrada.": "No stations found.",
  "O ChatGPT não respondeu ao pedido.": "ChatGPT did not respond to the request.",
  "Abra o arquivo pelo botão Importar CSV para carregar as viagens.": "Select Import CSV to load trips from your file.",
  "estacoes-nyc-2026-12-23.csv": "nyc-stations-2026-12-23.csv",
  "estacoes-nyc-da-base.csv": "nyc-stations-in-dataset.csv"
};

const initialLang = new URLSearchParams(location.search).get('lang') === 'en' ? 'en' : 'pt';
let language = initialLang;
function uiText(portuguese, values) {
  const pattern = language === 'en' && Object.hasOwn(english, portuguese) ? english[portuguese] : portuguese;
  return values ? pattern.replace(/\{(\w+)\}/g, (_, key) => String(values[key])) : pattern;
}

function makeFormats(locale) {
  const date = options => new Intl.DateTimeFormat(locale, {timeZone:'UTC', ...options});
  return {
    number: new Intl.NumberFormat(locale),
    decimal: new Intl.NumberFormat(locale, {minimumFractionDigits:2, maximumFractionDigits:2}),
    percent: new Intl.NumberFormat(locale, {style:'percent', minimumFractionDigits:1, maximumFractionDigits:1}),
    date: date({year:'numeric',month:'2-digit',day:'2-digit'}),
    monthDay: date({month:'2-digit',day:'2-digit'}),
    mapDate: date({year:'numeric',month:'short',day:'2-digit'})
  };
}
const languageFormats = {pt:makeFormats('pt-BR'), en:makeFormats('en-US')};
let formats = languageFormats[language];

// Bind only the original interface. CSV file names and station names are user data.
const localizedLabels = [];
for (const root of document.querySelectorAll('title, header, main')) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode, original = node.data, key = original.trim();
    if (Object.hasOwn(english, key)) {
      localizedLabels.push(() => { node.data = original.replace(key, () => uiText(key)); });
    }
  }
  for (const element of root.querySelectorAll('[aria-label], [title], [placeholder]')) {
    for (const attr of ['aria-label','title','placeholder']) {
      const key = element.getAttribute(attr);
      if (key && Object.hasOwn(english, key)) localizedLabels.push(() => element.setAttribute(attr, uiText(key)));
    }
  }
}
function localizeInterface(lang) {
  language = lang;
  formats = languageFormats[lang];
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';
  for (const render of localizedLabels) render();
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === lang));
  }
}

// The stored polygon is the largest connected land component of Manhattan in NYC Open Data gthc-hcne.
// Coordinates are unmodified WGS84 [longitude, latitude], including the interior ring.
const islandReference=JSON.parse(document.getElementById('islandData').textContent);
const rideGroups=[
  {label:'Casual · clássica',color:'#f5bd55'},
  {label:'Casual · elétrica',color:'#ff8076'},
  {label:'Membro · clássica',color:'#70b9ff'},
  {label:'Membro · elétrica',color:'#57dec2'},
  {label:'Categoria incompleta',color:'#aeb6b6'}
];
const CASUAL = 0, MEMBER = 1, CLASSIC = 0, ELECTRIC = 1, UNKNOWN_TYPE = 2;
function visibleRideGroups(hasIncomplete) {
  return hasIncomplete ? rideGroups : rideGroups.slice(0, 4);
}
function classifyRide(user, bicycle) {
  const userValue = String(user || '').trim().toLowerCase();
  const bikeValue = String(bicycle || '').trim().toLowerCase();
  let rider = UNKNOWN_TYPE, bike = UNKNOWN_TYPE;
  if (userValue === 'member' || userValue === 'subscriber') rider = MEMBER;
  if (userValue === 'casual' || userValue === 'customer') rider = CASUAL;
  if (bikeValue === 'classic_bike') bike = CLASSIC;
  if (bikeValue === 'electric_bike') bike = ELECTRIC;
  const group = rider === UNKNOWN_TYPE || bike === UNKNOWN_TYPE ? 4 : 2 * rider + bike;
  return {rider, bike, group};
}
function indexIsland(rings) {
  const xs=rings.flat().map(p=>p[0]),ys=rings.flat().map(p=>p[1]);
  const west=Math.min(...xs),east=Math.max(...xs),south=Math.min(...ys),north=Math.max(...ys);
  const bands=Array.from({length:256},()=>[]);
  const band=y=>Math.max(0,Math.min(bands.length-1,Math.floor((y-south)/(north-south)*bands.length)));
  for(const ring of rings)for(let i=1;i<ring.length;i++){
    const [ax,ay]=ring[i-1],[bx,by]=ring[i];
    if(ax===bx && ay===by)continue;
    const edge=[ax,ay,bx,by];
    for(let j=band(Math.min(ay,by));j<=band(Math.max(ay,by));j++)bands[j].push(edge);
  }
  return (lat,lon)=>{
    if(!Number.isFinite(lat)||!Number.isFinite(lon)||lon<west||lon>east||lat<south||lat>north)return false;
    let inside=false;
    for(const [ax,ay,bx,by] of bands[band(lat)]){
      if(lat<Math.min(ay,by) || lat>Math.max(ay,by))continue;
      const cross=(lon-ax)*(by-ay)-(lat-ay)*(bx-ax);
      if(Math.abs(cross)<=1e-13*(Math.abs(bx-ax)+Math.abs(by-ay)) &&
         lon>=Math.min(ax,bx) && lon<=Math.max(ax,bx))return true;
      if((ay>lat)!==(by>lat) && ((by>ay && cross<0)||(by<ay && cross>0)))inside=!inside;
    }
    return inside;
  };
}
const onManhattanIsland=indexIsland(islandReference.rings);

