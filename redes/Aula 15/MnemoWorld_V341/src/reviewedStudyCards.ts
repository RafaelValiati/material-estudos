import type { Database, Deck, Flashcard } from './types';
import { freshSrs } from './srs';

/** Baralhos reais que já revisamos juntos. IDs estáveis impedem importações duplicadas. */
export const PRACTICE_PACK_VERSION = 1;
export const PRACTICE_COLLECTION_ID = 'mw-trt-reviewed-collection';
const STAMP = '2026-11-20T12:00:00.000Z';
const PACK = {
  "sip": {
    "name": "SIP • Sinalização VoIP",
    "color": "#8da8f5",
    "cards": [
      [
        "Qual é a principal função do SIP?",
        "Estabelecer, modificar e encerrar sessões multimídia."
      ],
      [
        "Qual organização padronizou o SIP?",
        "IETF."
      ],
      [
        "A qual camada pertence o SIP?",
        "Camada de aplicação."
      ],
      [
        "Qual é o formato das mensagens SIP?",
        "Texto ASCII."
      ],
      [
        "Com qual protocolo web a sintaxe SIP se parece?",
        "HTTP."
      ],
      [
        "Qual é a porta padrão do SIP sem TLS?",
        "5060 (UDP ou TCP)."
      ],
      [
        "Qual é a porta padrão do SIP com TLS (SIPS)?",
        "5061 (normalmente TCP)."
      ],
      [
        "O SIP transporta áudio e vídeo?",
        "Não. Ele realiza sinalização; a mídia pode ser transportada pelo RTP."
      ],
      [
        "O SIP garante QoS?",
        "Não."
      ],
      [
        "Qual método SIP inicia uma chamada?",
        "INVITE."
      ],
      [
        "Qual método SIP encerra uma chamada estabelecida?",
        "BYE."
      ],
      [
        "Qual método SIP cancela uma solicitação pendente?",
        "CANCEL."
      ],
      [
        "Qual método SIP confirma a resposta final ao INVITE?",
        "ACK."
      ],
      [
        "Qual método SIP registra o endereço de contato?",
        "REGISTER."
      ],
      [
        "Qual método SIP consulta capacidades de um terminal?",
        "OPTIONS."
      ],
      [
        "O que faz um servidor Proxy SIP?",
        "Intermedeia e encaminha requisições SIP."
      ],
      [
        "O que faz um servidor Registrar SIP?",
        "Registra a localização e o endereço de contato do usuário."
      ],
      [
        "O que faz um servidor Redirect SIP?",
        "Informa ao cliente para onde redirecionar a requisição."
      ],
      [
        "No SIP, o que faz o User Agent Client (UAC)?",
        "Envia requisições SIP."
      ],
      [
        "No SIP, o que faz o User Agent Server (UAS)?",
        "Recebe requisições SIP e envia respostas."
      ]
    ]
  },
  "rtp": {
    "name": "RTP, RTCP, RTSP e VoIP",
    "color": "#62c9bb",
    "cards": [
      [
        "O que significa RTP?",
        "Real-time Transport Protocol."
      ],
      [
        "Qual é a função do RTP?",
        "Transportar áudio e vídeo em tempo real."
      ],
      [
        "A qual camada pertence o RTP?",
        "Aplicação."
      ],
      [
        "Qual protocolo de transporte o RTP utiliza normalmente?",
        "UDP."
      ],
      [
        "O RTP garante a entrega dos pacotes?",
        "Não."
      ],
      [
        "O RTP garante a ordenação dos pacotes?",
        "Não."
      ],
      [
        "O RTP fornece QoS por si só?",
        "Não."
      ],
      [
        "O que o número de sequência do RTP ajuda a detectar?",
        "Perda e ordem de pacotes."
      ],
      [
        "Para que serve o timestamp no RTP?",
        "Indicar o instante de reprodução e auxiliar a sincronização."
      ],
      [
        "O que significa SSRC no RTP?",
        "Synchronization Source."
      ],
      [
        "Quantos bits possui o SSRC no RTP?",
        "32 bits."
      ],
      [
        "O RTP utiliza uma porta fixa?",
        "Não. Utiliza portas dinâmicas, tradicionalmente pares."
      ],
      [
        "Qual é a relação tradicional entre portas RTP e RTCP?",
        "O RTCP usa a porta RTP + 1."
      ],
      [
        "O RTP pode operar em unicast e multicast?",
        "Sim."
      ],
      [
        "O que significa RTCP?",
        "RTP Control Protocol."
      ],
      [
        "Qual é a função do RTCP?",
        "Monitorar a sessão RTP e fornecer relatórios de qualidade."
      ],
      [
        "Quais métricas o RTCP relata?",
        "Jitter, perda de pacotes e informações de atraso."
      ],
      [
        "O RTCP transporta áudio e vídeo?",
        "Não."
      ],
      [
        "O RTCP corrige a perda de pacotes automaticamente?",
        "Não. Apenas monitora e relata."
      ],
      [
        "Qual é a função do RTSP?",
        "Controlar a reprodução de fluxos de mídia."
      ],
      [
        "Quais comandos de reprodução o RTSP utiliza?",
        "PLAY, PAUSE e TEARDOWN."
      ],
      [
        "Qual é a porta padrão do RTSP?",
        "554."
      ],
      [
        "O RTSP transporta diretamente o conteúdo multimídia?",
        "Não. Controla o fluxo, mas não transporta a mídia."
      ],
      [
        "Qual protocolo protege o tráfego RTP?",
        "SRTP."
      ],
      [
        "Quais propriedades de segurança o SRTP oferece?",
        "Confidencialidade, integridade e autenticação."
      ],
      [
        "Quais são os três componentes funcionais do VoIP?",
        "Sinalização, codec e transporte de mídia."
      ],
      [
        "Quais são dois protocolos de sinalização VoIP?",
        "SIP e H.323."
      ],
      [
        "Qual é a função do codec no VoIP?",
        "Codificar e decodificar a voz ou o vídeo."
      ]
    ]
  },
  "qos": {
    "name": "QoS • IntServ, DiffServ e Baldes",
    "color": "#f0bd74",
    "cards": [
      [
        "O que é latência em redes?",
        "Atraso na transmissão dos pacotes."
      ],
      [
        "O que é jitter em redes?",
        "Variação do atraso entre pacotes."
      ],
      [
        "O que é perda de pacotes?",
        "Pacotes que não chegam ao destino."
      ],
      [
        "Para que serve o buffer de reprodução no VoIP?",
        "Suavizar variações de atraso (jitter)."
      ],
      [
        "O que o IntServ faz?",
        "Reserva recursos por fluxo para oferecer QoS."
      ],
      [
        "Qual protocolo de sinalização o IntServ usa?",
        "RSVP."
      ],
      [
        "O que significa RSVP?",
        "Resource Reservation Protocol."
      ],
      [
        "Qual é uma limitação do IntServ?",
        "Baixa escalabilidade devido à manutenção de estado por fluxo."
      ],
      [
        "Como o DiffServ diferencia o tráfego?",
        "Classifica pacotes usando DSCP."
      ],
      [
        "Quantos bits tem o campo DSCP?",
        "6 bits."
      ],
      [
        "Qual PHB é associado a tráfego de voz no DiffServ?",
        "EF (Expedited Forwarding)."
      ],
      [
        "O que faz a fila FIFO?",
        "Atende os pacotes em ordem de chegada."
      ],
      [
        "Qual problema pode surgir na fila prioritária?",
        "Starvation das filas de menor prioridade."
      ],
      [
        "O que significa WFQ?",
        "Weighted Fair Queuing."
      ],
      [
        "O que é LLQ em QoS?",
        "Fila de baixa latência, com prioridade limitada para tráfego sensível."
      ],
      [
        "Qual é o objetivo do Traffic Shaping?",
        "Suavizar rajadas e reduzir congestionamentos."
      ],
      [
        "O que faz o Leaky Bucket?",
        "Regulariza a saída em taxa constante no modelo clássico."
      ],
      [
        "O que acontece quando o buffer do Leaky Bucket enche?",
        "Pacotes excedentes podem ser descartados."
      ],
      [
        "O que o Token Bucket acumula?",
        "Tokens (fichas)."
      ],
      [
        "Para que servem os tokens acumulados?",
        "Permitir transmissões em rajadas."
      ],
      [
        "O que acontece quando o balde de tokens está cheio?",
        "Tokens excedentes são descartados."
      ],
      [
        "Qual balde permite rajadas de tráfego?",
        "Token Bucket."
      ]
    ]
  },
  "crypto": {
    "name": "Criptografia e Segurança",
    "color": "#cf9cee",
    "cards": [
      [
        "O que significa TLS?",
        "Transport Layer Security."
      ],
      [
        "Qual é a função principal do TLS?",
        "Proteger a comunicação com confidencialidade, integridade e autenticação."
      ],
      [
        "Após o handshake TLS, qual tipo de criptografia protege os dados?",
        "Criptografia simétrica."
      ],
      [
        "Quais são os principais protocolos do IPsec?",
        "AH, ESP e IKE."
      ],
      [
        "O que o AH fornece no IPsec?",
        "Autenticação e integridade; não fornece confidencialidade."
      ],
      [
        "O que o ESP pode fornecer no IPsec?",
        "Confidencialidade, integridade e autenticação."
      ],
      [
        "Qual é a porta UDP usual do IKE?",
        "500."
      ],
      [
        "Qual é a porta UDP do NAT-T no IPsec?",
        "4500."
      ],
      [
        "Qual é o número de protocolo IP do ESP?",
        "50."
      ],
      [
        "Qual é o número de protocolo IP do AH?",
        "51."
      ],
      [
        "AES é um algoritmo simétrico ou assimétrico?",
        "Simétrico."
      ],
      [
        "Qual é o tamanho do bloco do AES?",
        "128 bits."
      ],
      [
        "Quais tamanhos de chave o AES aceita?",
        "128, 192 e 256 bits."
      ],
      [
        "Quantas rodadas tem o AES-128?",
        "10."
      ],
      [
        "Quantas rodadas tem o AES-192?",
        "12."
      ],
      [
        "Quantas rodadas tem o AES-256?",
        "14."
      ],
      [
        "O DES possui quantas rodadas?",
        "16."
      ],
      [
        "Qual é o tamanho efetivo da chave do DES?",
        "56 bits."
      ],
      [
        "O RC4 é uma cifra de fluxo ou de bloco?",
        "Fluxo."
      ],
      [
        "Qual é o tamanho do hash MD5?",
        "128 bits."
      ],
      [
        "Qual é o tamanho do hash SHA-1?",
        "160 bits."
      ],
      [
        "Qual é o tamanho do hash SHA-256?",
        "256 bits."
      ],
      [
        "Qual é o tamanho do hash SHA-512?",
        "512 bits."
      ],
      [
        "Para que serve um salt em hashes de senha?",
        "Adicionar aleatoriedade e dificultar tabelas pré-computadas."
      ],
      [
        "O RSA utiliza criptografia simétrica ou assimétrica?",
        "Assimétrica."
      ],
      [
        "O que uma assinatura digital garante?",
        "Autenticidade, integridade e não repúdio."
      ],
      [
        "O que é uma autoridade certificadora (AC)?",
        "Entidade que emite e assina certificados digitais."
      ],
      [
        "Qual formato padrão de certificado digital estudamos?",
        "X.509."
      ],
      [
        "Qual é a função do OCSP?",
        "Consultar o status de revogação de um certificado."
      ],
      [
        "Qual é a porta padrão do LDAP com TLS direto?",
        "636."
      ],
      [
        "Qual é a principal função de um SIEM?",
        "Centralizar, normalizar e correlacionar eventos de segurança."
      ]
    ]
  }
} as const;

export const practicePackDeckCount = Object.keys(PACK).length;
export const practicePackCardCount = Object.values(PACK).reduce((sum, deck) => sum + deck.cards.length, 0);

export function importReviewedStudyCards(data: Database): Database {
  const knownDecks = new Set(data.decks.map(deck => deck.id));
  const knownCards = new Set(data.cards.map(card => card.id));
  const newDecks: Deck[] = [];
  const newCards: Flashcard[] = [];
  if (!knownDecks.has(PRACTICE_COLLECTION_ID)) {
    newDecks.push({ id:PRACTICE_COLLECTION_ID, name:'TRT • Flashcards que já revisamos', subject:'Tecnologia da Informação', kind:'collection', color:'#82c2df', icon:'folder', createdAt:STAMP, parentId:null });
  }
  for (const [slug, pack] of Object.entries(PACK)) {
    const deckId=`mw-trt-reviewed-${slug}`;
    if (!knownDecks.has(deckId)) {
      newDecks.push({ id:deckId, parentId:PRACTICE_COLLECTION_ID, name:pack.name, subject:'TRT • TI', kind:'deck', color:pack.color, icon:'cards', createdAt:STAMP });
    }
    pack.cards.forEach(([front,back],index) => {
      const cardId=`${deckId}-${String(index+1).padStart(3,'0')}`;
      if (knownCards.has(cardId)) return;
      newCards.push({id:cardId,deckId,front,back,format:'basic',createdAt:STAMP,srs:freshSrs()});
    });
  }
  if (!newDecks.length && !newCards.length && data.studyPackVersion===PRACTICE_PACK_VERSION) return data;
  return { ...data, decks:[...data.decks,...newDecks],cards:[...data.cards,...newCards],studyPackVersion:PRACTICE_PACK_VERSION };
}
