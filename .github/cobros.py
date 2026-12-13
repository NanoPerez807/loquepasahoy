#!/usr/bin/env python3
"""Robot de cobros de loquepasahoy.es: apunta en la web los pagos de Stripe (tuneos, pueblos de oro y de diamante, colores del tejado y vecinos de honor).

Lo usa el robot de GitHub (.github/workflows/cobros.yml) cada 10 minutos y también se puede usar a mano. Escribe dos archivos:
  data/cobros-libro.json   el libro: un apunte por pago, con la huella del pago (no el pago: un resumen sha256) y lo que se compró.
  data/cobros.json         lo que lee la web: apoyos, vecinos y tuneos sumados (se rehace entero desde el libro cada vez).
NUNCA guarda ni enseña datos de quien paga (nombre, correo, dirección): solo el código del pueblo, la cosa y la cantidad.
Los nombres de los vecinos de honor no se publican solos: su apoyo de oro cuenta al momento, y el nombre espera a que alguien lo revise.
Una compra puede llevar varias cosas para el mismo pueblo (en la página de pago se cambia la cantidad y se añaden cosas: así se paga una
sola comisión): el robot lee cada línea de la compra por su precio de Stripe (PRECIO_ID) y apunta una cosa por línea.
«Para tus pueblos» (desde el 06-12): oro o Navidad para 3 pueblos en un solo pago (OR3-24057-49219_08089: el pueblo de la referencia y los
que van detrás); las 3 unidades de cada pack se reparten por turnos entre esos pueblos (cada pack igual) y el importe, en céntimos exactos
(un apunte por pueblo).
«El relevo» (desde el 08-12, 4 €): un pueblo caído pasa el relevo a uno que sigue en pie (REL-<caído>-<el que sigue>): flores para el caído
(FLO, 1 €) y un apoyo de oro para el otro (ORO, 3 €), los dos con «pack» REL y «rel» = el otro pueblo; con eso, cobros.json lleva «relevos»
(el que sigue → {caído: relevos}) y la web pinta el banderín en su casita.
«Pueblo de honor» (desde el 12-12, 17 €): vecino de honor + combo pueblo completo para el mismo pueblo (PDH-24057-vaca_gafas, las cosas como
en el combo): un apunte VEC con la huella del pago (su nombre, como el de cualquier vecino de honor, espera a que alguien lo revise: --nombre
HUELLA), uno ORO, uno PNV y los tuneos, todos con «pack» PDH y el importe en céntimos exactos.
«Pack Nochevieja» (desde el 13-12, 3 €): 4 tuneos nuevos para el mismo pueblo, un voto de cada: las doce uvas, gorro de cotillón,
serpentinas y el reloj de las campanadas (PNO-24057). Se apunta como 4 apuntes TUN con «pack» PNO y el importe en céntimos exactos
(0,75 € cada uno): nada nuevo en cobros.json. Esas 4 cosas también se venden sueltas (TUN-24057-uvas) y valen en los packs a elegir.
«El muro de LQP» (desde el 13-12): apoyar al canal con lo que cada uno quiera (precio libre, desde 1 €) a cambio de una casilla en el muro de
la web, con su nombre y, si quiere, un mensaje. NO es del juego (no da puntos ni toca el sorteo). MEC-nueva: casilla nueva (su id = las 10
primeras cifras de la huella del pago; el nombre y el mensaje esperan a que alguien los revise: --casilla); MEC-<id>: lo que se pone suma en
esa casilla (la puede mejorar cualquiera, como un pueblo); PEG-<id>-<cosa>: una pegatina para esa casilla (1 €, también suma). Lo que lleva
una casilla en total da su nivel (básica, bronce 5 €, plata 10 €, oro 25 € y leyenda 50 €); en cobros.json van las casillas, los últimos,
el top del mes (el del último pago del muro) y el histórico, con sus puntos (1 € = 1 punto, como los pueblos).
Frases (desde el 13-12, 5 € cada una; la frase la escribe quien paga en la página de pago y espera a que alguien la revise: --frase):
PAN-24057: una pancarta con su frase en la casita de un pueblo (5 puntos para el pueblo; en cobros.json, «pancartas»: código → frases);
PEF-<id>: una pegatina con su frase en una casilla del muro (suma 5 puntos a la casilla; en el muro, «f»: sus frases).

uso (desde la raíz del repo de la web):
  python3 .github/cobros.py --stripe              lee de Stripe los pagos nuevos (necesita la variable STRIPE_KEY, una clave restringida
                                                  de solo lectura de «Checkout Sessions») y los apunta
  python3 .github/cobros.py --json sesiones.json  lo mismo, con las sesiones de Checkout guardadas en un archivo (lista, o {"data": [...]})
  python3 .github/cobros.py --resumen             cómo va todo
  python3 .github/cobros.py --pendientes          vecinos de honor a la espera de nombre
  python3 .github/cobros.py --nombre HUELLA "Marta G."    pone el nombre (revisado) de un vecino de honor
  python3 .github/cobros.py --sin-nombre HUELLA   vecino de honor cuyo nombre no se publica (su apoyo de oro sigue contando)
  python3 .github/cobros.py --devuelto ID_O_HUELLA     pago devuelto: deja de contar
  python3 .github/cobros.py --ya ID [ID…]         pagos apuntados por otro camino (a mano): el robot no los vuelve a contar
  python3 .github/cobros.py --frase HUELLA "Frase"    pone la frase (revisada) de una pancarta (PAN) o de una pegatina con frase del muro (PEF)
  python3 .github/cobros.py --sin-frase HUELLA     pancarta o pegatina cuya frase no se publica (sus puntos siguen contando)
  python3 .github/cobros.py --casilla ID "Nombre" ["Mensaje"]   nombre y mensaje (revisados) de una casilla del muro (ID: la casilla o la
                                                  huella del pago que la abrió). Nombre «-»: sale como anónimo. Sin mensaje: sin mensaje
  python3 .github/cobros.py --regalo "Motivo" "Nombre" ["Mensaje"]   casilla de honor en el muro: un regalo de LQP (p. ej., el ganador
        de un concurso). No es un cobro: sale con su sello «Regalo de LQP», sin puntos, y no cuenta para el top. Se cambia con --casilla ID.
  python3 .github/cobros.py --sin-regalo ID     quita una casilla de honor (si nadie le ha puesto nada pagado)
"""
import hashlib, json, os, re, sys, time, unicodedata, urllib.error, urllib.parse, urllib.request
from datetime import datetime, timezone

RAIZ = os.environ.get('COBROS_RAIZ') or os.getcwd()
F_LIBRO = os.path.join(RAIZ, 'data', 'cobros-libro.json')
F_WEB = os.path.join(RAIZ, 'data', 'cobros.json')
F_PUEBLOS = os.path.join(RAIZ, 'data', 'pueblos.json')
PRECIO = {'TUN': 100, 'ORO': 300, 'VEC': 1000, 'PRI': 500, 'PKT': 400, 'PKO': 800, 'PNV': 300, 'FLO': 100, 'NEG': 5000, 'PK3': 250, 'PKX': 750, 'CMB': 900, 'DIA': 1000, 'COL': 100, 'OR3': 800, 'NV3': 800, 'REL': 400, 'PDH': 1700, 'PNO': 300, 'MEC': 100, 'PEG': 100, 'PAN': 500, 'PEF': 500}   # céntimos, IVA (MEC: lo mínimo; el importe es libre) incluido (PKT: pack de 5 tuneos · PKO: pack de 3 oros · PRI: primer plano · PNV: pack Navidad · FLO: flores · NEG: apoyo de negocio · OR3 y NV3: oro y Navidad para 3 pueblos · REL: el relevo · PDH: pueblo de honor · PNO: pack Nochevieja)
PRIMER = {'inicio': '2026-11-27', 'fin': '2026-12-31', 'cupo': 10, 'cierre_h': 14}   # primer plano: 10 por episodio; lo pagado antes de las 14:00 (Madrid) va al de ese día
COSAS = ['gorro', 'luces', 'gafas', 'bigote', 'vaca', 'corona', 'boina', 'ciguena', 'paraguas', 'flotador', 'limon', 'nieve', 'arbol', 'estrella',
         'uvas', 'cotillon', 'serpentinas', 'reloj']   # el orden de la tienda (las 4 últimas, desde el 13-12: las de Nochevieja)
NAVIDAD = ['luces', 'nieve', 'arbol', 'estrella']   # lo que lleva el pack Navidad (un voto de cada por pack)
NOCHEVIEJA = ['uvas', 'cotillon', 'serpentinas', 'reloj']   # lo que lleva el pack Nochevieja (desde el 13-12, 3 €: un voto de cada por pack)
COLORES = ['azul', 'verde', 'morado', 'rosa', 'negro']   # colores del tejado (desde el 01-12, 1 € cada voto: lleva el más votado). DIA: pueblo de diamante (10 €)
PACK_T = {'PK3': 3, 'PKT': 5, 'PKX': 10}          # packs de tuneos A ELEGIR (desde el 29-11): votos por pack. En la referencia, las cosas van separadas
                                                   # por «_» y pueden repetirse (PK3-24057-vaca_gafas_vaca); «PKT-24057-vaca» = 5 votos de vaca, como siempre
COMBO = {'ORO': 270, 'PNV': 270}                   # combo pueblo completo (9 €): oro + pack Navidad + 5 tuneos a elegir. Reparto del importe para
                                                   # el cuadre: 2,70 + 2,70 + 3,60 € (lo mismo que por separado, con el 10 % menos en cada cosa)
PUEBLOS3 = {'OR3': 'ORO', 'NV3': 'PNV'}           # «para tus pueblos» (desde el 06-12, 8 € cada pack): 3 apoyos de oro (OR3) o 3 packs Navidad (NV3)
                                                   # repartidos por turnos entre los pueblos de la referencia (como mucho 3, sin repetir)
RELEVO = {'FLO': 100, 'ORO': 300}                  # el relevo (desde el 08-12, 4 €): flores para el caído + un apoyo de oro para el que sigue en pie (el importe, así)
HONOR = {'VEC': 850, 'ORO': 255, 'PNV': 255}       # pueblo de honor (desde el 12-12, 17 €): vecino de honor + combo (oro + pack Navidad + 5 tuneos a elegir). Reparto
                                                   # del importe para el cuadre: lo de suelto (10 + 3 + 3 € y 4 € los 5 tuneos = 20 €) con un 15 % menos; los tuneos, lo que queda (3,40 €)
NOMBRE_PACK = {'PK3': 'PACK DE 3 TUNEOS', 'PKT': 'PACK DE 5 TUNEOS', 'PKX': 'PACK DE 10 TUNEOS', 'CMB': 'COMBO PUEBLO COMPLETO', 'PKO': 'PACK DE 3 OROS',
               'OR3': 'ORO PARA 3 PUEBLOS', 'NV3': 'NAVIDAD PARA 3 PUEBLOS', 'REL': 'RELEVO', 'PDH': 'PUEBLO DE HONOR', 'PNO': 'PACK NOCHEVIEJA'}
PRECIO_ID = {   # precio de Stripe → tipo (los precios se ven en la página de pago: no son secretos)
    'price_1UfpeN1p5e7gGFT3skohqbja': 'TUN', 'price_1Ufimc1p5e7gGFT3U79as1fQ': 'ORO', 'price_1Ufimg1p5e7gGFT3iGIFB8H7': 'VEC',
    'price_1UgB5f1p5e7gGFT3OTb4r2OM': 'PRI', 'price_1UgB5j1p5e7gGFT3y0CET0Lr': 'PKT', 'price_1UgB5l1p5e7gGFT39g5i9Psq': 'PKO',
    'price_1UgCSz1p5e7gGFT3gTogCtth': 'PNV', 'price_1UgCT11p5e7gGFT3fqAtnh06': 'FLO', 'price_1UgE7m1p5e7gGFT3x2uRNCpX': 'NEG',
    'price_1Ugubv1p5e7gGFT3uIPBTfBK': 'PK3', 'price_1UgufI1p5e7gGFT3nImaeHAg': 'PKX', 'price_1UgufL1p5e7gGFT34RHWVfNI': 'CMB',
    'price_1UhxWp1p5e7gGFT3yhPvbvvq': 'DIA', 'price_1UhxWs1p5e7gGFT3IZKMyTwU': 'COL',
    'price_1UjUef1p5e7gGFT3Dvq9XWiQ': 'OR3', 'price_1UjUej1p5e7gGFT3TPer2jcp': 'NV3', 'price_1UkDZc1p5e7gGFT3zXSB2aZZ': 'REL',
    'price_1UlfWM1p5e7gGFT3iRjExufE': 'PDH', 'price_1Um21a1p5e7gGFT3Tqm3Q18D': 'PNO',
    'price_1UmImf1p5e7gGFT3yk4fybxf': 'MEC', 'price_1UmImg1p5e7gGFT3neXBwl7o': 'PEG',
    'price_1UmK731p5e7gGFT3cGPkPLvH': 'PAN', 'price_1UmK741p5e7gGFT39O0R8pEl': 'PEF',   # 5 € (los de 10 €, sin estrenar, se desactivaron el 13-12)
    'price_1UmK5j1p5e7gGFT3ZjZKfA5l': 'PAN', 'price_1UmK5k1p5e7gGFT3Aym5FzTH': 'PEF'}
PEGATINAS = ['corona', 'arbol', 'gafas', 'fuego', 'estrella', 'corazon', 'cohete', 'trofeo']   # las pegatinas del muro (1 € cada una)
NIVELES_MURO = [0, 500, 1000, 2500, 5000]   # céntimos en total para cada nivel de casilla: básica, bronce, plata, oro y leyenda
MURO_TOP = 10                               # cuántas casillas salen en el top del mes y en el histórico
GUIA = 'guia'   # las compras de la guía (su enlace de pago lleva metadata tipo «guia») no son del juego: no se apuntan
GUIA_CUENTA = ('oferta19', 'normal40')   # desde el 30-11: de las guías a 19 € (las 3 primeras) y a 40 € se guarda SOLO la huella, en el libro
                                         # aparte («guia»), para que la web diga cuántas quedan a 19 € y para el cuadre (19 y 40 € también
                                         # pueden ser pedidos del juego)
VENTANA = 7 * 86400                                       # se miran los pagos de los últimos 7 días (una sesión de pago caduca a las 24 h)


class Mal(Exception):
    pass


def todos_los_pueblos(D):
    """código → nombre de TODOS los pueblos que juegan: los municipios (data/pueblos.json, 5 cifras) y las aldeas, pedanías,
    parroquias y núcleos (data/aldeas.json, 11 cifras = municipio + 6 cifras de su unidad poblacional; ver web-src/aldeas.py)."""
    M = json.load(open(os.path.join(D, 'pueblos.json'), encoding='utf-8'))
    P = {p[0]: p[1] for p in M}
    fa = os.path.join(D, 'aldeas.json')
    if os.path.exists(fa):
        A = json.load(open(fa, encoding='utf-8')); nom = A['nom'].split('|'); i = 0
        for k, n in enumerate(A['mun']):
            suf = 0
            for r in range(n):
                suf = suf + A['cod'][i] if r else A['cod'][i]
                P[M[k][0] + str(suf).zfill(6)] = nom[i] + ' (' + M[k][1] + ')'; i += 1
    return P


def huella(id_pago):
    return hashlib.sha256(id_pago.encode()).hexdigest()[:24]


def norm(s):
    return re.sub(r'[^a-z0-9]+', ' ', ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower()).strip()


def limpia_nombre(s):
    s = re.sub(r'[\x00-\x1f<>{}]', ' ', str(s))
    return re.sub(r'\s+', ' ', s).strip()[:30].strip()


def limpia_frase(s):
    s = re.sub(r'[\x00-\x1f<>{}]', ' ', str(s))
    return re.sub(r'\s+', ' ', s).strip()[:25].strip()


def limpia_mensaje(s):
    s = re.sub(r'[\x00-\x1f<>{}]', ' ', str(s))
    return re.sub(r'\s+', ' ', s).strip()[:80].strip()


def mes_madrid(t):
    from datetime import timedelta
    return (datetime.fromtimestamp(int(t), timezone.utc) + timedelta(hours=1)).strftime('%Y-%m')   # España peninsular en invierno; en verano, como mucho 1 h de diferencia


def muro_de(L):
    """El muro de LQP para la web: cada casilla con su nombre y mensaje (si están revisados), su nivel, sus puntos (1 € = 1 punto; «pm», los del
    mes del top) y sus pegatinas, y tres listas de ids (los últimos, el top del mes del último pago del muro y el histórico)."""
    cas, ultimo = {}, 0
    for r in L.get('regalos') or []:      # casillas de honor (--regalo): regalos de LQP, no son cobros y no suman puntos
        cas[r['cas']] = {'tot': 0, 'mes': {}, 'd': [], 'f': [], 's0': r.get('creado') or 0, 's': r.get('creado') or 0,
                         'n': r.get('nombre'), 'm': r.get('mensaje'), 'rg': r.get('motivo') or 'Primer mes de LQP'}
    for p in sorted(L['pagos'], key=lambda p: (p.get('creado') or 0, p['h'])):
        if p.get('devuelto') or p['t'] not in ('MEC', 'PEG', 'PEF') or not p.get('cas'):
            continue
        c = cas.setdefault(p['cas'], {'tot': 0, 'mes': {}, 'd': [], 'f': [], 's0': p.get('creado') or 0, 's': 0})
        cent = int(p.get('cent') or PRECIO[p['t']] * int(p.get('n', 1)))
        c['tot'] += cent; m = mes_madrid(p.get('creado') or 0); c['mes'][m] = c['mes'].get(m, 0) + cent
        c['s'] = max(c['s'], p.get('creado') or 0); ultimo = max(ultimo, p.get('creado') or 0)
        if p['t'] == 'PEG' and p.get('k') in PEGATINAS and p['k'] not in c['d']:
            c['d'].append(p['k'])
        if p['t'] == 'PEF' and p.get('frase'):
            c['f'].append(p['frase'])
        if p['t'] == 'MEC' and p.get('nueva'):
            c['s0'] = p.get('creado') or 0
            for k, v in (('n', p.get('nombre')), ('m', p.get('mensaje'))):
                if v:
                    c[k] = v
            if p.get('revisar'):
                c['rev'] = True
            elif not p.get('nombre'):
                c['anon'] = True
    if not cas:
        return {}
    mes = mes_madrid(ultimo or max(c['s'] for c in cas.values()) or time.time())
    sal = {}
    for i, c in cas.items():
        nv = max(k for k, u in enumerate(NIVELES_MURO) if c['tot'] >= u)
        sal[i] = {k: v for k, v in (('n', c.get('n')), ('m', c.get('m')), ('nv', nv), ('d', c['d']), ('f', c['f']), ('rev', c.get('rev')), ('anon', c.get('anon')), ('rg', c.get('rg')), ('s', c['s'])) if v not in (None, [], False)}
        sal[i]['nv'] = nv
        sal[i]['pt'] = c['tot'] / 100 if c['tot'] % 100 else c['tot'] // 100     # puntos: 1 € = 1 punto (como el ranking de los pueblos)
        if c['mes'].get(mes):
            sal[i]['pm'] = c['mes'][mes] / 100 if c['mes'][mes] % 100 else c['mes'][mes] // 100   # los del mes del top
    ids = sorted(cas)
    return {'c': {i: sal[i] for i in ids},
            'ultimos': sorted(ids, key=lambda i: (-cas[i]['s'], i)),
            'mes': mes, 'top': sorted((i for i in ids if cas[i]['mes'].get(mes)), key=lambda i: (-cas[i]['mes'][mes], cas[i]['s0'], i))[:MURO_TOP],
            'historico': sorted((i for i in ids if cas[i]['tot'] > 0), key=lambda i: (-cas[i]['tot'], cas[i]['s0'], i))[:MURO_TOP],
            **({'honor': sorted((i for i in ids if cas[i].get('rg')), key=lambda i: (cas[i]['s0'], i))} if any(cas[i].get('rg') for i in ids) else {})}


def apuntes_muro(s, base, ref, ls, L):
    """Un pago del muro de LQP → su apunte (MEC o PEG), con el importe que se pagó."""
    cent = euros_cent(s)
    if not cent:
        raise Mal('pago del muro sin importe en euros: revisar a mano')
    hay = {p['cas'] for p in (L or {}).get('pagos', []) if p.get('t') == 'MEC' and p.get('nueva') and not p.get('devuelto')} | {r['cas'] for r in (L or {}).get('regalos') or []}
    mp = re.match(r'^PEG-([0-9a-f]{10})-([a-z]+)$', ref)
    tipos = {k for k, _ in (ls or [])}
    mf = re.match(r'^PEF-([0-9a-f]{10})$', ref)
    if mf or 'PEF' in tipos or (s.get('metadata') or {}).get('tipo') == 'muro_frase':   # pegatina con su frase (5 €): la frase espera a que alguien la revise
        if not mf or mf[1] not in hay:
            return [dict(base, t='RARO', nota=f'pegatina con frase del muro con referencia «{ref}» (sin casilla conocida): revisar a mano')]
        return [dict(base, t='PEF', cas=mf[1], cent=cent, revisar=True)]
    if mp or 'PEG' in tipos or (s.get('metadata') or {}).get('tipo') == 'muro_pegatina':
        if not mp or mp[1] not in hay or mp[2] not in PEGATINAS:
            return [dict(base, t='RARO', nota=f'pegatina del muro con referencia «{ref}» (sin casilla o sin pegatina conocida): revisar a mano')]
        n = sum(q for k, q in (ls or []) if k == 'PEG') or 1
        return [dict(base, t='PEG', cas=mp[1], k=mp[2], n=n, cent=cent)]
    mm = re.match(r'^MEC-([0-9a-f]{10})$', ref)
    if mm and mm[1] in hay:
        return [dict(base, t='MEC', cas=mm[1], cent=cent)]
    nota = {'nota': f'mejora para una casilla que no existe («{ref}»): casilla nueva'} if mm else {}
    return [dict(base, t='MEC', cas=base['h'][:10], nueva=True, cent=cent, revisar=True, **nota)]


def lee_libro():
    if not os.path.exists(F_LIBRO):
        return {'pagos': []}
    L = json.load(open(F_LIBRO, encoding='utf-8'))
    L.setdefault('pagos', [])
    return L


def escribe(L):
    """Guarda el libro y rehace lo que lee la web. Solo escribe si algo cambia (así el robot no hace commits vacíos)."""
    W = suma(L)
    libro = json.dumps(L, ensure_ascii=False, indent=1) + '\n'
    viejo = open(F_LIBRO, encoding='utf-8').read() if os.path.exists(F_LIBRO) else ''
    web_viejo = json.load(open(F_WEB, encoding='utf-8')) if os.path.exists(F_WEB) else None
    cambia = libro != viejo or not web_viejo or {k: v for k, v in web_viejo.items() if k != 'actualizado'} != W
    if not cambia:
        return False
    W = dict(actualizado=datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), **W)
    os.makedirs(os.path.dirname(F_LIBRO), exist_ok=True)
    open(F_LIBRO, 'w', encoding='utf-8').write(libro)
    open(F_WEB, 'w', encoding='utf-8').write(json.dumps(W, ensure_ascii=False, separators=(',', ':')) + '\n')
    return True


def suma(L):
    apoyos, vecinos, tuneos, flores, negocios, diamantes, colores, relevos, pancartas = {}, {}, {}, {}, [], {}, {}, {}, {}
    for p in L['pagos']:
        if p.get('devuelto') or p['t'] in ('YA', 'RARO', 'MEC', 'PEG', 'PEF'):   # MEC, PEG y PEF: el muro de LQP, aparte (muro_de)
            continue
        c, n = p['c'], int(p.get('n', 1))
        if p['t'] == 'TUN':
            d = tuneos.setdefault(c, {})
            d[p['k']] = d.get(p['k'], 0) + n
        elif p['t'] == 'PNV':                       # pack Navidad: un voto para cada cosa de Navidad
            d = tuneos.setdefault(c, {})
            for k in NAVIDAD:
                d[k] = d.get(k, 0) + n
        elif p['t'] == 'FLO':
            flores[c] = flores.get(c, 0) + n
        elif p['t'] == 'ORO':
            apoyos[c] = apoyos.get(c, 0) + n
            if p.get('pack') == 'REL' and p.get('rel'):   # el relevo: el banderín del pueblo caído («rel») en la casita del que sigue en pie
                d = relevos.setdefault(c, {})
                d[p['rel']] = d.get(p['rel'], 0) + n
        elif p['t'] == 'PAN':                       # pancarta: su frase, cuando esté revisada (sus puntos los suma la web desde el libro)
            if p.get('frase'):
                pancartas.setdefault(c, []).append(p['frase'])
        elif p['t'] == 'DIA':                       # pueblo de diamante
            diamantes[c] = diamantes.get(c, 0) + n
        elif p['t'] == 'COL':                       # votos para el color del tejado
            d = colores.setdefault(c, {})
            d[p['k']] = d.get(p['k'], 0) + n
        elif p['t'] == 'NEG':                       # apoyo de negocio: sus puntos los suma la web desde el libro; el cartel, cuando el nombre esté revisado
            if p.get('nombre'):
                negocios.append({'c': c, 'n': p['nombre'], 'k': n})
        elif p['t'] == 'VEC':                       # con nombre revisado sale como vecino (y la web le suma su apoyo); si no, cuenta como apoyo suelto
            if p.get('nombre'):                     # 3 vecinos de una vez = el nombre 3 veces (la web lo enseña «×3»)
                vecinos.setdefault(c, []).extend([p['nombre']] * n)
            else:
                apoyos[c] = apoyos.get(c, 0) + n
    tuneos = {c: {k: d[k] for k in COSAS if k in d} for c, d in sorted(tuneos.items())}
    colores = {c: {k: d[k] for k in COLORES if k in d} for c, d in sorted(colores.items())}
    extra = {'guia': {k: len(v) for k, v in sorted(L['guia'].items())}} if L.get('guia') else {}   # guías vendidas a 19 y 40 € (la web: «quedan N»)
    rel = {'relevos': {c: dict(sorted(d.items())) for c, d in sorted(relevos.items())}} if relevos else {}   # el que sigue → {caído: relevos} (sin relevos, ni la clave)
    mu = muro_de(L)
    pan = {'pancartas': dict(sorted(pancartas.items()))} if pancartas else {}   # sin pancartas, ni la clave
    muro = {'muro': mu} if mu else {}               # el muro de LQP (sin casillas, ni la clave)
    return {**extra, 'apoyos': dict(sorted(apoyos.items())), 'vecinos': dict(sorted(vecinos.items())), 'tuneos': tuneos, 'flores': dict(sorted(flores.items())), 'negocios': negocios, 'primeros': primeros(L),
            'diamantes': dict(sorted(diamantes.items())), 'colores': colores, **rel, **pan, **muro}


def primeros(L):
    """Primer plano: cada pago, por orden de llegada, al primer episodio con hueco (10 por episodio) desde el de su día (si se pagó antes de las 14:00 de Madrid) o el siguiente.
    Si un pago lleva varios, van a episodios seguidos."""
    from datetime import date, timedelta
    ini, fin = date.fromisoformat(PRIMER['inicio']), date.fromisoformat(PRIMER['fin']); usados = {}
    pagos = sorted((p for p in L['pagos'] if p['t'] == 'PRI' and not p.get('devuelto')), key=lambda p: (p['creado'], p['h']))
    for p in pagos:
        loc = datetime.fromtimestamp(p['creado'], timezone.utc) + timedelta(hours=1)          # Madrid en noviembre y diciembre: UTC+1
        d = max(ini, loc.date() + timedelta(days=0 if loc.hour < PRIMER['cierre_h'] else 1))
        for _ in range(int(p.get('n', 1))):
            while d <= fin and len(usados.get(d.isoformat(), [])) >= PRIMER['cupo']:
                d += timedelta(days=1)
            if d > fin:
                break
            usados.setdefault(d.isoformat(), []).append(p['c'])
            d += timedelta(days=1)                  # 3 primeros planos de una vez: tres episodios seguidos, no tres veces en el mismo
    return dict(sorted(usados.items()))


def euros_cent(s):
    if (s.get('currency') or '').lower() == 'eur':
        return int(s.get('amount_total') or 0)
    cc = s.get('currency_conversion') or {}
    return int(cc.get('amount_total') or 0) if (cc.get('source_currency') or '').lower() == 'eur' else 0


def cantidad(s, tipo):
    """Cuántas unidades, por el importe (cuando no se tienen las líneas de la compra)."""
    eur = None
    if (s.get('currency') or '').lower() == 'eur':
        eur = s.get('amount_total')
    else:
        cc = s.get('currency_conversion') or {}
        if (cc.get('source_currency') or '').lower() == 'eur':
            eur = cc.get('amount_total')
    if not eur:
        raise Mal('no sé cuánto se pagó en euros')
    return max(1, round(int(eur) / PRECIO[tipo]))


def lineas_de(s, lineas=None):
    """[(tipo, cantidad)] de cada línea de la compra (tipo None si el precio no está en PRECIO_ID), o None si no se tienen."""
    if lineas is None:
        li = s.get('line_items')
        lineas = li.get('data') if isinstance(li, dict) else None
    if not lineas:
        return None
    sal = []
    for x in lineas:
        pr = x.get('price')
        pid = (pr.get('id') if isinstance(pr, dict) else pr) or ''
        sal.append((PRECIO_ID.get(pid), max(1, int(x.get('quantity') or 1))))
    return sal


def cosa_top(L, c):
    """El tuneo más pedido de un pueblo (para un tuneo añadido en la página de pago sin decir cuál): «lleva lo que más se pida»."""
    d = {}
    for p in (L or {}).get('pagos', []):
        if p.get('t') == 'TUN' and p.get('c') == c and not p.get('devuelto'):
            d[p['k']] = d.get(p['k'], 0) + int(p.get('n', 1))
    return max(COSAS, key=lambda k: (d.get(k, 0), -COSAS.index(k)))


def color_top(L, c):
    """El color de tejado más votado de un pueblo (para un color añadido en la página de pago sin decir cuál)."""
    d = {}
    for p in (L or {}).get('pagos', []):
        if p.get('t') == 'COL' and p.get('c') == c and not p.get('devuelto'):
            d[p['k']] = d.get(p['k'], 0) + int(p.get('n', 1))
    return max(COLORES, key=lambda k: (d.get(k, 0), -COLORES.index(k)))


def elegidas(resto, votos):
    """Las cosas de un pack a elegir: «vaca_gafas_boina» → ['vaca', 'gafas', 'boina'], con `votos` cosas en total (si faltan, se
    repiten en orden; si sobran, se cortan). None si alguna no está en la tienda."""
    ks = [norm(x).replace(' ', '') for x in (resto or '').split('_') if x.strip()]
    if not ks or any(k not in COSAS for k in ks):
        return None
    return [ks[i % len(ks)] for i in range(votos)]


def reparte(base, c, ks, cent, pack, con_base=True):
    """Apuntes de tuneos de un pack a elegir: uno por cosa (con sus votos) y el importe repartido en céntimos exactos (lo que sobra, al
    primero), para que el cuadre sume lo cobrado. El primero lleva la huella del pago (si con_base) y los demás «+PACK:cosa»."""
    cuenta = {}
    for k in ks:
        cuenta[k] = cuenta.get(k, 0) + 1
    V = len(ks); partes = {k: cent * v // V for k, v in cuenta.items()}
    partes[ks[0]] += cent - sum(partes.values())
    sal = []
    for i, (k, v) in enumerate(cuenta.items()):
        h = base['h'] if (i == 0 and con_base) else base['h'] + '+' + pack + ':' + k
        a = {x: y for x, y in base.items() if x not in ('h', 'cent')}
        sal.append(dict(a, h=h, t='TUN', c=c, k=k, n=v, pack=pack, cent=partes[k]))
    return sal


def sus_pueblos(c, resto, P):
    """Los pueblos de un pack «para tus pueblos»: el de la referencia y los que van detrás separados por «_» (OR3-24057-49219_08089), sin
    repetir, que existan y como mucho 3. Si lo de detrás no son pueblos del juego, solo el de la referencia (se lleva todo)."""
    L = [c]
    for x in (resto or '').split('_'):
        if re.fullmatch(r'\d{5}|\d{11}', x) and x in (P or {}) and x not in L:
            L.append(x)
    return L[:3]


def uno(base, t, c, resto, n, P=None):
    """Los apuntes del libro de n unidades de la cosa t para el pueblo c (una lista: un pack a elegir o un combo da varios).
    P (los pueblos del juego) solo hace falta para «para tus pueblos», que reparte entre varios."""
    if t in PUEBLOS3:                                # oro o Navidad para 3 pueblos: 3 unidades por pack, por turnos (con 2 pueblos, al primero le tocan 2);
        ps, U = sus_pueblos(c, resto, P), 3 * n      # cada pack más (cantidad n) se reparte igual que el primero
        cuenta = [(3 // len(ps) + (1 if i < 3 % len(ps) else 0)) * n for i in range(len(ps))]
        cent = int(base.get('cent') or n * PRECIO[t]); partes = [cent * k // U for k in cuenta]; partes[0] += cent - sum(partes)
        a = {x: y for x, y in base.items() if x not in ('h', 'cent')}
        rep = {'rep': len(ps)} if len(ps) > 1 else {}
        return [dict(a, h=base['h'] if i == 0 else base['h'] + '+' + t + ':' + p, t=PUEBLOS3[t], c=p, n=cuenta[i], pack=t, cent=partes[i], **rep)
                for i, p in enumerate(ps)]
    if t == 'REL':                                   # el relevo: flores para el caído (el de la referencia) y un apoyo de oro para el que sigue en pie
        otro = next((x for x in (resto or '').split('_') if re.fullmatch(r'\d{5}|\d{11}', x) and x in (P or {}) and x != c), None)
        cent = int(base.get('cent') or n * PRECIO[t]); cf = cent * RELEVO['FLO'] // PRECIO[t]
        a = {x: y for x, y in base.items() if x not in ('h', 'cent')}
        if not otro:                                 # sin el otro pueblo (o no es del juego): todo para el de la referencia, como en «para tus pueblos»
            return [dict(a, h=base['h'], t='FLO', c=c, n=n, pack=t, cent=cf), dict(a, h=base['h'] + '+REL:' + c, t='ORO', c=c, n=n, pack=t, cent=cent - cf)]
        return [dict(a, h=base['h'], t='FLO', c=c, n=n, pack=t, rel=otro, cent=cf), dict(a, h=base['h'] + '+REL:' + otro, t='ORO', c=otro, n=n, pack=t, rel=c, cent=cent - cf)]
    if t in PACK_T:                                  # pack de tuneos a elegir (3, 5 o 10 votos por pack)
        ks = elegidas(resto, PACK_T[t])
        if ks is None:
            return [dict(base, t='RARO', c=c, nota=f'pack de tuneos «{resto}» con algo que no está en la tienda: revisar a mano')]
        return reparte(base, c, ks * n, int(base.get('cent') or n * PRECIO[t]), t)
    if t == 'CMB':                                   # combo pueblo completo: oro + pack Navidad + 5 tuneos a elegir
        ks = elegidas(resto, 5)
        if ks is None:
            return [dict(base, t='RARO', c=c, nota=f'combo con tuneos «{resto}» que no están en la tienda: revisar a mano')]
        cent = int(base.get('cent') or n * PRECIO['CMB']); co = cent * COMBO['ORO'] // PRECIO['CMB']; cn = cent * COMBO['PNV'] // PRECIO['CMB']
        a = {x: y for x, y in base.items() if x != 'cent'}
        return [dict(a, t='ORO', c=c, n=n, pack='CMB', cent=co), dict(a, h=base['h'] + '+CMB:PNV', t='PNV', c=c, n=n, pack='CMB', cent=cn)] \
            + reparte(base, c, ks * n, cent - co - cn, 'CMB', con_base=False)
    if t == 'PDH':                                   # pueblo de honor: vecino de honor + oro + pack Navidad + 5 tuneos a elegir (como el combo)
        ks = elegidas((resto or '').split('__')[0], 5)    # si algún día va el nombre detrás («vaca_gafas__Marta_G»), no cuenta: el nombre se lee en Stripe
        if ks is None:
            return [dict(base, t='RARO', c=c, nota=f'pueblo de honor con tuneos «{resto}» que no están en la tienda: revisar a mano')]
        cent = int(base.get('cent') or n * PRECIO['PDH']); cv, co, cn = (cent * HONOR[k] // PRECIO['PDH'] for k in ('VEC', 'ORO', 'PNV'))
        a = {x: y for x, y in base.items() if x != 'cent'}
        return [dict(a, t='VEC', c=c, n=n, pack='PDH', cent=cv, revisar=True),          # la huella del pago, sin más: así --nombre HUELLA lo encuentra
                dict(a, h=base['h'] + '+PDH:ORO', t='ORO', c=c, n=n, pack='PDH', cent=co),
                dict(a, h=base['h'] + '+PDH:PNV', t='PNV', c=c, n=n, pack='PDH', cent=cn)] \
            + reparte(base, c, ks * n, cent - cv - co - cn, 'PDH', con_base=False)
    if t == 'PNO':                                   # pack Nochevieja: un voto de cada cosa de Nochevieja (4 apuntes TUN, 0,75 € cada uno)
        return reparte(base, c, NOCHEVIEJA * n, int(base.get('cent') or n * PRECIO[t]), t)
    if t == 'PKO':                                   # pack de 3 oros
        return [dict(base, t='ORO', c=c, n=3 * n, pack='PKO')]
    if t in ('PRI', 'PNV', 'FLO', 'ORO', 'DIA'):     # primer plano · pack Navidad · flores para un pueblo caído · oro · diamante
        return [dict(base, t=t, c=c, n=n)]
    if t == 'COL':                                   # color del tejado (COL-24057-azul)
        k = norm(resto).replace(' ', '')
        if k not in COLORES:
            return [dict(base, t='RARO', c=c, nota=f'color «{k}» que no está en la tienda: revisar a mano')]
        return [dict(base, t='COL', c=c, k=k, n=n)]
    if t == 'PAN':                                   # pancarta con su frase (5 €): la frase espera a que alguien la revise; sus puntos cuentan ya
        return [dict(base, t='PAN', c=c, n=n, revisar=True)]
    if t == 'NEG':                                   # apoyo de negocio (50 € cada uno): el nombre del cartel espera a que alguien lo revise
        return [dict(base, t='NEG', c=c, n=n, revisar=True)]
    if t == 'TUN':
        k = norm(resto).replace(' ', '')
        if k not in COSAS:
            return [dict(base, t='RARO', c=c, nota=f'tuneo «{k}» que no está en la tienda: revisar a mano')]
        return [dict(base, t='TUN', c=c, k=k, n=n)]
    return [dict(base, t='VEC', c=c, n=n, revisar=True)]


def apuntes(s, P, lineas=None, L=None):
    """Una sesión de Checkout pagada → sus apuntes del libro (sin datos de quien paga): lo de la referencia y, si en la página
    de pago se añadieron otras cosas, un apunte más por cada una (huella de la compra + «+TIPO»), todo para el mismo pueblo."""
    ref = (s.get('client_reference_id') or '').strip()
    h = huella(s['id'])
    base = {'h': h, 'creado': int(s.get('created') or 0)}
    ls0 = lineas_de(s, lineas)
    if re.match(r'^(MEC|PEG|PEF)-', ref) or ({k for k, _ in (ls0 or [])} & {'MEC', 'PEG', 'PEF'}) or str((s.get('metadata') or {}).get('tipo', '')).startswith('muro'):
        return apuntes_muro(s, base, ref, ls0, L)     # el muro de LQP: no es del juego
    m = re.match(r'^(TUN|ORO|VEC|PRI|PKT|PKO|PNV|FLO|NEG|PK3|PKX|CMB|DIA|COL|OR3|NV3|REL|PDH|PNO|PAN)-(\d{11}|\d{5})(?:-([A-Za-z0-9_]+))?$', ref)      # 5 cifras: municipio · 11: aldea, pedanía, parroquia…
    if not m or m[2] not in P:
        return [dict(base, t='RARO', nota='referencia sin pueblo: revisar a mano en Stripe')]
    t, c, resto = m[1], m[2], m[3] or ''
    ls, extra = lineas_de(s, lineas), {}
    if ls is None:
        n = cantidad(s, t)
    else:
        n = sum(q for k, q in ls if k in (None, t)) or 1                 # las líneas de lo de la referencia (o de un precio que no conozco)
        for k, q in ls:
            if k and k != t:
                extra[k] = extra.get(k, 0) + q
    cent = euros_cent(s)
    if cent and not extra:
        base['cent'] = cent
    elif extra:
        base['cent'] = n * PRECIO[t]
    sal = uno(base, t, c, resto, n, P)
    for k, q in sorted(extra.items(), key=lambda kv: list(PRECIO).index(kv[0])):
        r = resto.split('__')[0].split('_')[0] if t in ('TUN', 'CMB', 'PDH') or t in PACK_T else cosa_top(L, c)   # un tuneo añadido: el de la referencia, o lo que más se pida
        if k in PACK_T or k in ('CMB', 'PDH'):
            r = resto.split('__')[0] if t in ('TUN', 'CMB', 'PDH') or t in PACK_T else cosa_top(L, c)
        if k == 'COL':                               # un color añadido en la página de pago: el más votado del pueblo
            r = color_top(L, c)
        sal += uno({'h': h + '+' + k, 'creado': base['creado'], 'cent': q * PRECIO[k], 'anadido': True}, k, c, r, q, P)
    return sal


def stripe(ruta, clave, **q):
    url = os.environ.get('STRIPE_API', 'https://api.stripe.com/v1/') + ruta + ('?' + urllib.parse.urlencode(q) if q else '')
    pet = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + clave, 'Stripe-Version': '2024-06-20'})
    for intento in range(3):
        try:
            with urllib.request.urlopen(pet, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503) and intento < 2:
                time.sleep(2 + 3 * intento); continue
            raise Mal(f'Stripe respondió {e.code} en {ruta.split("/")[0]}' + (' (¿la clave restringida tiene permiso de lectura de Checkout Sessions?)' if e.code in (401, 403) else ''))
        except urllib.error.URLError as e:
            if intento < 2:
                time.sleep(3); continue
            raise Mal(f'no se puede hablar con Stripe: {e.reason}')


def sesiones_stripe(clave, desde):
    q, sal = {'status': 'complete', 'limit': 100, 'created[gte]': desde}, []
    while True:
        r = stripe('checkout/sessions', clave, **q)
        sal += r.get('data') or []
        if not r.get('has_more') or not r.get('data'):
            return sal
        q['starting_after'] = r['data'][-1]['id']


def nuevos(sesiones, L, P, clave=None):
    hechas = {p['h'] for p in L['pagos']}
    dichos, n = [], 0
    for s in sorted(sesiones, key=lambda s: s.get('created') or 0):
        if not str(s.get('id', '')).startswith('cs_') or s.get('payment_status') != 'paid' or s.get('status') not in (None, 'complete'):
            continue
        if huella(s['id']) in hechas:
            continue
        if (s.get('metadata') or {}).get('tipo') == GUIA:   # la guía: se vende aparte, no es del juego
            pr = (s.get('metadata') or {}).get('precio')
            if pr in GUIA_CUENTA:
                lista = L.setdefault('guia', {}).setdefault(pr, [])
                if huella(s['id']) not in lista:
                    lista.append(huella(s['id'])); n += 1; dichos.append(f'guía vendida ({pr}): ya van {len(lista)}')
            continue
        lineas = None
        if clave:                                    # de cada línea solo se usa el precio y la cantidad
            li = stripe(f'checkout/sessions/{s["id"]}/line_items', clave, limit=20)
            lineas = [{'price': (x.get('price') or {}).get('id'), 'quantity': x.get('quantity')} for x in li.get('data') or []]
        try:
            aa = apuntes(s, P, lineas, L)
        except Mal as e:
            aa = [{'h': huella(s['id']), 'creado': int(s.get('created') or 0), 't': 'RARO', 'nota': str(e)}]
        for a in aa:
            L['pagos'].append(a); hechas.add(a['h']); n += 1
            dichos.append(describe(a, P))
    return n, dichos


def describe(a, P):
    if a.get('anadido'):
        return describe(dict(a, anadido=False), P) + ' · añadido en la página de pago'
    if a['t'] == 'RARO':
        return f'RARO {a["h"][:8]} · {a.get("nota", "")}'
    if a['t'] == 'MEC':
        return (f'MURO: casilla nueva {a["cas"]} ({a["cent"] / 100:.2f} €) · el nombre y el mensaje, cuando se revisen (--casilla {a["cas"]})' if a.get('nueva')
                else f'MURO: {a["cent"] / 100:.2f} € más para la casilla {a["cas"]}') + (f' · {a["nota"]}' if a.get('nota') else '')
    if a['t'] == 'PEG':
        return f'MURO: pegatina «{a["k"]}» x{a["n"]} para la casilla {a["cas"]}'
    if a['t'] == 'PEF':
        return f'MURO: pegatina con frase para la casilla {a["cas"]} · la frase, cuando se revise (--frase {corta(a["h"])})'
    pueblo =f'{P.get(a["c"], "?")} ({a["c"]})'
    if a['t'] == 'TUN':
        return f'{NOMBRE_PACK.get(a.get("pack"), "PACK") if a.get("pack") else "TUNEO"} {a["k"]} x{a["n"]} → {pueblo}'
    if a['t'] == 'ORO' and a.get('pack') == 'REL':
        return f'RELEVO: ORO x{a["n"]} → {pueblo}' + (f' · lleva el relevo de {P.get(a["rel"], "?")} ({a["rel"]})' if a.get('rel') else ' · sin el otro pueblo: todo para este')
    if a['t'] == 'ORO':
        return f'{"COMBO PUEBLO COMPLETO: ORO" if a.get("pack") == "CMB" else "PUEBLO DE HONOR: ORO" if a.get("pack") == "PDH" else "ORO PARA 3 PUEBLOS" if a.get("pack") == "OR3" else "PACK DE 3 OROS" if a.get("pack") else "ORO"} x{a["n"]} → {pueblo}'
    if a['t'] == 'PRI':
        return f'PRIMER PLANO x{a["n"]} → {pueblo}'
    if a['t'] == 'PNV':
        return f'{"COMBO PUEBLO COMPLETO: " if a.get("pack") == "CMB" else "PUEBLO DE HONOR: " if a.get("pack") == "PDH" else "NAVIDAD PARA 3 PUEBLOS: " if a.get("pack") == "NV3" else ""}PACK NAVIDAD x{a["n"]} (luces, nieve, árbol y estrella) → {pueblo}'
    if a['t'] == 'FLO':
        return f'{"RELEVO: " if a.get("pack") == "REL" else ""}FLORES x{a["n"]} → {pueblo}' + (f' · pasa el relevo a {P.get(a["rel"], "?")} ({a["rel"]})' if a.get('rel') else '')
    if a['t'] == 'DIA':
        return f'DIAMANTE x{a["n"]} → {pueblo}'
    if a['t'] == 'PAN':
        return f'PANCARTA x{a["n"]} → {pueblo} · sus puntos ya cuentan; la frase, cuando se revise (--frase {corta(a["h"])})'
    if a['t'] == 'COL':
        return f'COLOR DEL TEJADO {a["k"]} x{a["n"]} → {pueblo}'
    if a['t'] == 'NEG':
        return f'APOYO DE NEGOCIO x{a["n"]} ({a["n"] * 50} €) → {pueblo} · sus puntos ya cuentan; el cartel, cuando se revise el nombre (huella {corta(a["h"])})'
    return f'{"PUEBLO DE HONOR: " if a.get("pack") == "PDH" else ""}VECINO DE HONOR{" x" + str(a["n"]) if int(a.get("n", 1)) > 1 else ""} → {pueblo} · su apoyo de oro ya cuenta; el nombre, cuando se revise (huella {corta(a["h"])})'


def corta(h):
    return h[:12] + h[24:] if '+' in h else h[:12]


def busca(L, clave, vale=None):
    clave = clave.strip()
    h = huella(clave) if clave.startswith('cs_') else clave
    hay = [p for p in L['pagos'] if p['h'] == h]
    if not hay:
        b, _, k = h.partition('+')
        hay = [p for p in L['pagos'] if p['h'].startswith(b) and (p['h'].partition('+')[2] == k if k else True)]
        if len(hay) > 1 and vale:
            hay = [p for p in hay if vale(p)] or hay
        if len(hay) > 1 and not k:
            hay = [p for p in hay if '+' not in p['h']] or hay
    if len(hay) != 1:
        raise Mal(f'{"ningún" if not hay else "más de un"} pago con la huella {h[:12]}…')
    return hay[0]


def resumen(L, P):
    W = suma(L)
    cuenta = {}
    for p in L['pagos']:
        k = p['t'] + (' devuelto' if p.get('devuelto') else '')
        cuenta[k] = cuenta.get(k, 0) + 1
    euros = sum(p.get('cent') or int(p.get('n', 1)) * PRECIO[p['t']] for p in L['pagos'] if p['t'] in PRECIO and not p.get('devuelto')) / 100
    print(f'apuntes: {len(L["pagos"])} · ' + ', '.join(f'{k} {v}' for k, v in sorted(cuenta.items())) + f' · cobrado por el robot: unos {euros:.0f} € (IVA incluido, sin comisiones)')
    T = W['tuneos']
    print(f'tuneos: {sum(sum(d.values()) for d in T.values())} votos en {len(T)} pueblos · oro suelto: {sum(W["apoyos"].values())} en {len(W["apoyos"])} pueblos · vecinos con nombre: {sum(len(v) for v in W["vecinos"].values())}')
    for c, d in sorted(T.items(), key=lambda kv: -sum(kv[1].values()))[:10]:
        print(f'  {P.get(c, "?")} ({c}): ' + ', '.join(f'{k} {n}' for k, n in sorted(d.items(), key=lambda kv: -kv[1])))
    pend = [p for p in L['pagos'] if p['t'] in ('VEC', 'NEG', 'MEC', 'PAN', 'PEF') and p.get('revisar') and not p.get('devuelto')]
    if pend:
        print(f'vecinos de honor, negocios, casillas, pancartas y frases del muro a la espera de revisión: {len(pend)} (python3 .github/cobros.py --pendientes)')
    if W.get('muro'):
        print(f'muro de LQP: {len(W["muro"]["c"])} casillas · ' + ', '.join(f'{n} {sum(1 for c in W["muro"]["c"].values() if c["nv"] == k)}' for k, n in enumerate(['básicas', 'bronce', 'plata', 'oro', 'leyenda'])))
    raros = [p for p in L['pagos'] if p['t'] == 'RARO']
    if raros:
        print(f'pagos RAROS (sin pueblo o con algo que no está en la tienda): {len(raros)} → revisarlos a mano en Stripe')


def main(a):
    if not a or a[0] in ('-h', '--help'):
        print(__doc__); return 0
    P = todos_los_pueblos(os.path.dirname(F_PUEBLOS))
    L = lee_libro()
    try:
        if a[0] == '--stripe':
            clave = os.environ.get('STRIPE_KEY', '').strip()
            if not clave:
                print('Falta STRIPE_KEY: no hago nada.'); return 0
            if clave.startswith('sk_'):
                print('ojo: es una clave secreta completa; basta (y es más seguro) una restringida de solo lectura (rk_…).')
            desde = max(int(L.get('desde') or 0), int(time.time()) - VENTANA)
            n, dichos = nuevos(sesiones_stripe(clave, desde), L, P, clave)
        elif a[0] == '--json':
            datos = json.load(open(a[1], encoding='utf-8'))
            n, dichos = nuevos(datos['data'] if isinstance(datos, dict) else datos, L, P)
        elif a[0] == '--resumen':
            resumen(L, P); return 0
        elif a[0] == '--pendientes':
            for p in L['pagos']:
                if p['t'] in ('VEC', 'NEG') and p.get('revisar') and not p.get('devuelto'):
                    print(f'  {p["h"]} · {"NEGOCIO" if p["t"] == "NEG" else "vecino"} · {P.get(p["c"], "?")} ({p["c"]}) · pagado el {datetime.fromtimestamp(p["creado"], timezone.utc):%d-%m %H:%M} UTC')
                if p['t'] == 'MEC' and p.get('revisar') and not p.get('devuelto'):
                    print(f'  {p["h"]} · casilla del muro {p["cas"]} · pagado el {datetime.fromtimestamp(p["creado"], timezone.utc):%d-%m %H:%M} UTC')
                if p['t'] in ('PAN', 'PEF') and p.get('revisar') and not p.get('devuelto'):
                    print(f'  {p["h"]} · {"PANCARTA de " + P.get(p["c"], "?") + " (" + p["c"] + ")" if p["t"] == "PAN" else "frase del muro, casilla " + p["cas"]} · pagado el {datetime.fromtimestamp(p["creado"], timezone.utc):%d-%m %H:%M} UTC')
            return 0
        elif a[0] in ('--frase', '--sin-frase'):
            p = busca(L, a[1], lambda p: p['t'] in ('PAN', 'PEF'))
            if p['t'] not in ('PAN', 'PEF'):
                raise Mal('ese pago no es de una pancarta ni de una pegatina con frase')
            if a[0] == '--frase':
                fr = limpia_frase(' '.join(a[2:]))
                if len(fr) < 2:
                    raise Mal('falta la frase')
                p['frase'] = fr; p.pop('sin_frase', None)
            else:
                p.pop('frase', None); p['sin_frase'] = True
            p.pop('revisar', None)
            n, dichos = 1, [(f'pancarta de {P.get(p["c"], "?")}' if p['t'] == 'PAN' else f'frase de la casilla {p["cas"]} del muro') + ': ' + (f'«{p["frase"]}»' if p.get('frase') else 'sin frase publicada')]
        elif a[0] == '--casilla':
            if len(a) < 3:
                raise Mal('uso: --casilla ID "Nombre" ["Mensaje"]')
            cl = a[1].strip()
            hay = [p for p in L['pagos'] if p['t'] == 'MEC' and p.get('nueva') and (p['cas'] == cl or p['h'].startswith(cl))] + [r for r in L.get('regalos') or [] if r['cas'] == cl]
            if len(hay) != 1:
                raise Mal(f'{"ninguna" if not hay else "más de una"} casilla del muro con «{cl[:12]}»')
            p = hay[0]
            if a[2].strip() == '-':
                p.pop('nombre', None)
            else:
                nombre = limpia_nombre(a[2])
                if len(nombre) < 2:
                    raise Mal('falta el nombre (o «-» para que salga como anónimo)')
                p['nombre'] = nombre
            msj = limpia_mensaje(' '.join(a[3:])) if len(a) > 3 else ''
            if msj:
                p['mensaje'] = msj
            else:
                p.pop('mensaje', None)
            p.pop('revisar', None)
            n, dichos = 1, [f'casilla {p["cas"]} del muro: ' + (f'«{p["nombre"]}»' if p.get('nombre') else 'anónima') + (f' · «{p["mensaje"]}»' if p.get('mensaje') else ' · sin mensaje')]
        elif a[0] == '--regalo':      # casilla de honor: un regalo de LQP en el muro (p. ej., el ganador de un concurso); no es un cobro y no suma puntos
            if len(a) < 3:
                raise Mal('uso: --regalo "Motivo" "Nombre" ["Mensaje"]')
            motivo, nombre = limpia_mensaje(a[1]), limpia_nombre(a[2])
            if len(motivo) < 3 or len(nombre) < 2:
                raise Mal('falta el motivo o el nombre')
            ahora, ya, k = int(time.time()), {p.get('cas') for p in L['pagos']} | {r['cas'] for r in L.get('regalos') or []}, 0
            while True:
                cid = hashlib.sha256(f'regalo:{motivo}:{nombre}:{ahora}:{k}'.encode()).hexdigest()[:10]
                if cid not in ya:
                    break
                k += 1
            r = {'cas': cid, 'motivo': motivo, 'nombre': nombre, 'creado': ahora}
            msj = limpia_mensaje(' '.join(a[3:])) if len(a) > 3 else ''
            if msj:
                r['mensaje'] = msj
            L.setdefault('regalos', []).append(r)
            n, dichos = 1, [f'casilla de honor {cid} en el muro («{motivo}»): «{nombre}»' + (f' · «{msj}»' if msj else ' · sin mensaje') + ' · es un regalo: no suma puntos']
        elif a[0] == '--sin-regalo':
            cl = a[1].strip() if len(a) > 1 else ''
            rs = [r for r in L.get('regalos') or [] if r['cas'] == cl]
            if len(rs) != 1:
                raise Mal(f'ninguna casilla de honor «{cl[:12]}»')
            if any(p.get('cas') == cl and not p.get('devuelto') for p in L['pagos']):
                raise Mal('esa casilla de honor ya tiene apoyos pagados: no se quita (mirarlo a mano)')
            L['regalos'].remove(rs[0])
            if not L['regalos']:
                L.pop('regalos')
            n, dichos = 1, [f'casilla de honor {cl} quitada del muro']
        elif a[0] in ('--nombre', '--sin-nombre'):
            p = busca(L, a[1], lambda p: p['t'] in ('VEC', 'NEG') and (p.get('revisar') or a[0] == '--sin-nombre'))
            if p['t'] not in ('VEC', 'NEG'):
                raise Mal('ese pago no es de un vecino de honor ni de un negocio')
            if a[0] == '--nombre':
                nombre = limpia_nombre(' '.join(a[2:]))
                if len(nombre) < 2:
                    raise Mal('falta el nombre')
                p['nombre'] = nombre
            else:
                p.pop('nombre', None); p['sin_nombre'] = True
            p.pop('revisar', None)
            n, dichos = 1, [f'{"negocio que apoya a" if p["t"] == "NEG" else "vecino de honor de"} {P.get(p["c"], "?")}: ' + (f'«{p["nombre"]}»' if p.get('nombre') else 'sin nombre publicado')]
        elif a[0] == '--devuelto':
            p = busca(L, a[1]); b = p['h'].partition('+')[0]
            grupo = [q for q in L['pagos'] if q['h'].partition('+')[0] == b] if '+' not in a[1] else [p]
            for q in grupo:
                q['devuelto'] = True
            n, dichos = len(grupo), ['devuelto: ' + describe(q, P) for q in grupo]
        elif a[0] == '--ya':
            hechas = {p['h'] for p in L['pagos']}
            nuevos_ya = [x for x in a[1:] if x.startswith('cs_') and huella(x) not in hechas]
            for x in nuevos_ya:
                L['pagos'].append({'h': huella(x), 't': 'YA', 'nota': 'apuntado a mano en juego.json'})
            n, dichos = len(nuevos_ya), [f'{len(nuevos_ya)} pagos marcados como ya apuntados a mano']
        else:
            raise Mal(f'no conozco «{a[0]}» (mira --help)')
    except Mal as e:
        print('MAL:', e); return 1
    for d in dichos:
        print(d)
    if escribe(L):
        print(f'{n} apunte(s) nuevo(s). Guardado en data/cobros-libro.json y data/cobros.json.')
    else:
        print('Nada nuevo.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
