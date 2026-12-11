#!/usr/bin/env python3
"""Haftalık konu özetlerini (araclar/ozetler/<sinif>-<ders>-<hafta>.json) durağan HTML sayfalarına çevirir.

Çıktı : public/ozet/<sinif>-<ders>-hafta-<n>.html  (sitenin üst/alt bölümüyle; kalemle üzerine yazılabilir)
        public/veri/icerikler.json → tür "Konu anlatımı" kaydı (sınıf ve ders sayfalarında görünür)
        public/sitemap.xml → özet adresleri
Özet metinleri özgündür (MEB kitabından cümle alınmaz); örneklerde "Cevabı göster" düğmesi <details> ile çalışır.
Bölüm kutuları: "kutu" {tur, metin, baslik?} ya da "kutular" [..]; tur bilgi | dikkat | kural | tanim | ipucu | hatirla.
Görsel ve kutular geniş ekranda metnin yanında durur; renkler ders rengiyle (stil.css "Konu özetleri", ders-<ad>).
Çalıştırma: LC_ALL=en_US.UTF-8 python3 araclar/ozet_uret.py
"""
import html
from html.parser import HTMLParser
import importlib.util
import json
import re
import sys
from pathlib import Path

ARACLAR = Path(__file__).resolve().parent
if str(ARACLAR) not in sys.path:
    sys.path.insert(0, str(ARACLAR))
PUBLIC = ARACLAR.parent / 'public'
_spec = importlib.util.spec_from_file_location('sayfa_uret', ARACLAR / 'sayfa_uret.py')
_sayfa = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_sayfa)          # yalnız işlevler; iç sayfaları main() yeniler

KAR = re.compile(r'\{(aci|olcu|dogru|vektor|devir|isin|parca|uzunluk|us|kesir|kok|koyu|ar|alt|formul|vurgu|renk|egik|i):([^{}]+)\}')
# Köke boşluksuz yapışık katsayı: 10{kok:42}, −3{kok:2}, a{kok:b}, (a ÷ c){kok:b ÷ d}, {kesir:1|2}{kok:12}.
# Katsayı kökle birlikte bölünmez bir kutuya alınır; tarayıcı satırı ikisinin arasından kırmaz.
KOK = re.compile(r'((?:[^\W_]|[−-])*\([^()<>{}|]*\)|(?:[^\W_]|[−-])+|\)|\{(?:kesir|us):[^{}]+\})?\{kok:([^{}]+)\}')
SEMBOL = {  # MEB 5. sınıf matematik programındaki gösterimler (⊥, //, AB doğrusu, [AB], |AB|, [AB, m(ABC), şapkalı ABC)
    'aci': '<span class="s-aci" role="img" aria-label="{1} açısı">{0}</span>',
    'olcu': 'm(<span class="s-aci" role="img" aria-label="{1} açısı">{0}</span>)',
    'dogru': '<span class="s-dogru" role="img" aria-label="{1} doğrusu">{0}</span>',
    'vektor': '<span class="s-vektor" role="img" aria-label="{1} vektörü">{0}</span>',   # fizik: üstte tek yönlü ok
    'devir': '<span class="s-devir">{0}</span>',   # devirli ondalık: tekrar eden basamakların üstü çizili
    'isin': '[{0}', 'parca': '[{0}]', 'uzunluk': '\ue000{0}\ue000',   # çubuklar e() sonunda '|' olur; kesir/kök/üs ayırıcısıyla karışmaz
    'koyu': '<b>{0}</b>',   # olumsuz kökteki vurgu: {koyu:değildir}
    'ar': '<bdi lang="ar" dir="rtl" style="font-size:1.3em;line-height:1.8">{0}</bdi>',
    'vurgu': '<em>{0}</em>',
    'egik': '<em>{0}</em>',
    'i': '<em>{0}</em>',
    'formul': '<code class="s-formul">{0}</code>',
}


def _us(ic):
    taban, _, us = ic.partition('|')   # {us:2|3} → 2³
    return f'{taban}<sup>{us}</sup>'


def _alt(ic):
    taban, _, indis = ic.partition('|')   # {alt:H|2} → H₂
    return f'{taban}<sub>{indis}</sub>' if indis else f'<sub>{taban}</sub>'


def _renk(ic):
    renk_adi, _, metin = ic.partition(':')
    if not metin:
        renk_adi, _, metin = ic.partition('|')
    return f'<span style="color:var(--{renk_adi}, var(--vurgu));font-weight:700">{metin or ic}</span>'


def _kesir(ic):
    pay, _, payda = ic.partition('|')   # {kesir:3|4} → pay üstte, payda altta (MEB gösterimi)
    return (f'<span class="s-kesir" role="math" aria-label="{_etiket(pay)} bölü {_etiket(payda)}">'
            f'<span>{pay}</span><span>{payda}</span></span>')


def _etiket(ic):
    class Etiket(HTMLParser):
        def __init__(self):
            super().__init__(); self.parcalar = []; self.atla = 0
        def handle_starttag(self, tag, attrs):
            if self.atla:
                self.atla += 1
            elif (ad := dict(attrs).get('aria-label')):
                self.parcalar.append(ad); self.atla = 1
            elif tag == 'sup':
                self.parcalar.append(' üssü ')
        def handle_endtag(self, tag):
            if self.atla: self.atla -= 1
        def handle_startendtag(self, tag, attrs):
            pass
        def handle_data(self, data):
            if not self.atla: self.parcalar.append(data)
    etiket = Etiket(); etiket.feed(ic)
    return html.escape(''.join(etiket.parcalar), quote=True)


def _kok(ic):
    # {kok:16 + 9}; isteğe bağlı derece: {kok:−27|3}.
    govde, _, derece = ic.partition('|')
    if derece and not (derece.isascii() and derece.isdigit() and int(derece) >= 2):
        raise ValueError('Kök derecesi 2 ya da daha büyük tam sayı olmalı: ' + derece)
    ad = f'{derece}. dereceden kök' if derece else 'karekök'
    indis = f'<span class="s-kok-derece" aria-hidden="true">{derece}</span>' if derece else ''
    return (f'<span class="s-kok" role="math" aria-label="{ad}: {_etiket(govde)}">{indis}'
            '<span class="s-kok-isaret" aria-hidden="true"><svg viewBox="0 0 16 24" preserveAspectRatio="none">'
            '<path d="M0 14 L4 12 L8 21 L14 0 H16 V1.5 H15 L8.5 24 L3.5 14 L1 15 Z" fill="currentColor"/>'
            '</svg></span>'
            f'<span class="s-kok-ic" aria-hidden="true">{govde}</span></span>')


def _kok_birlik(m):
    # Kutunun aria-label'ı yok: ekran okuyucu metni değişmez (katsayı, ardından "karekök: …").
    kok = _kok(m.group(2))
    return f'<span class="s-birlik" style="white-space:nowrap">{m.group(1)}{kok}</span>' if m.group(1) else kok


def e(metin):
    # Önce kaçış, sonra {aci:ABC} gibi sembol işaretleri MEB gösterimine çevrilir.
    if re.search(r'\\[A-Za-z]+[{ ]|\$[^$\n]*\\[A-Za-z]', str(metin)):   # LaTeX ($\\frac{a}{b}$) sitede dolar işaretiyle bozuk görünür
        raise ValueError('LaTeX çözülmez; araclar/latex_donustur.py --yaz ile site gösterimine çevirin: ' + str(metin)[:120])
    if any(isaret in str(metin) for isaret in '√∛∜'):
        raise ValueError('Kök kapsamını {kok:ifade} / {kok:ifade|derece} ile belirtin: ' + str(metin))
    metin = html.escape(str(metin)).replace(' · ', '\u00a0·\u00a0').replace(' × ', '\u00a0×\u00a0')   # çarpımlar satır sonunda bölünmez
    ozel = {'us': _us, 'kesir': _kesir, 'kok': _kok, 'alt': _alt, 'renk': _renk}
    # İçteki gösterim önce çözülür: kesir içindeki kök ve kök içindeki üs korunur.
    while KAR.search(metin):
        metin = KOK.sub(_kok_birlik, metin)   # kök önce: önündeki {kesir:..} katsayısı henüz çözülmemişken yakalanır
        metin = KAR.sub(lambda m: ozel[m.group(1)](m.group(2)) if m.group(1) in ozel else SEMBOL[m.group(1)].format(m.group(2), _etiket(m.group(2))), metin)
    if re.search(r'\{[a-z]+:[^{}\s]', metin):   # yanlış yazılmış gösterim ({kesr:3|4}) düz metin olarak sayfaya çıkmasın
        raise ValueError('Çözülmemiş gösterim: ' + metin[:120])
    return metin.replace('\ue000', '|')
# SVG metni e()'den geçmez (HTML öğeleri SVG içinde çalışmaz): görseldeki gösterim SVG karşılığına çevrilir.
SVG_SEMBOL = {
    'ar': '<tspan font-size="1.15em">{0}</tspan>',   # Arapça harfler kendiliğinden sağdan sola dizilir
    'koyu': '<tspan font-weight="700">{0}</tspan>',
    'vurgu': '<tspan font-style="italic">{0}</tspan>', 'egik': '<tspan font-style="italic">{0}</tspan>',
    'i': '<tspan font-style="italic">{0}</tspan>',
    'us': '<tspan baseline-shift="super" font-size="70%">{0}</tspan>',
    'alt': '<tspan baseline-shift="sub" font-size="70%">{0}</tspan>',
    'uzunluk': '|{0}|', 'isin': '[{0}', 'parca': '[{0}]', 'olcu': 'm({0})', 'aci': '∠{0}',
    'kesir': '{0}', 'dogru': '{0}', 'vektor': '{0}', 'devir': '{0}', 'formul': '{0}', 'renk': '{0}',
}   # kök çevrilmez: düz √ yayında yasak, çözülmemiş {kok:} yayın denetimine takılır


def svg_gosterim(svg):
    """SVG metin düğümlerindeki {ar:…}, {koyu:…} gibi gösterimi SVG öğelerine çevirir (iç içe olan önce)."""
    def cevir(m):
        ad, ic = m.group(1), m.group(2)
        if ad == 'kok':
            return m.group(0)
        if ad == 'kesir':
            ic = '/'.join(x.strip() for x in ic.split('|')[:2])
        return SVG_SEMBOL[ad].format(ic)

    def metin(m):
        ic = m.group(1)
        onceki = None
        while onceki != ic:
            onceki, ic = ic, re.sub(r'\{(aci|olcu|dogru|vektor|devir|isin|parca|uzunluk|us|kesir|koyu|ar|alt|formul|vurgu|renk|egik|i):([^{}]+)\}', cevir, ic)
        return f'>{ic}<'
    return re.sub(r'>([^<>]*)<', metin, svg) if isinstance(svg, str) and '{' in svg else svg


KUTU = {'dikkat': 'Dikkat', 'bilgi': 'Bilgi', 'kural': 'Kural', 'tanim': 'Tanım', 'ipucu': 'İpucu', 'hatirla': 'Hatırla'}
SIMGE = {  # 24×24 çizgi simgeleri (renk: currentColor)
    'bilgi': '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6"/><circle cx="12" cy="7.6" r=".6" fill="currentColor"/>',
    'dikkat': '<path d="M12 3.5 21.5 20h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>',
    'kural': '<path d="M12 3l8 3v6c0 4.6-3.4 8-8 9-4.6-1-8-4.4-8-9V6z"/><path d="m8.6 12 2.4 2.4 4.4-4.8"/>',
    'tanim': '<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
    'ipucu': '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/>',
    'hatirla': '<path d="M12 21s-6.5-5.6-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.2"/>',
}


def yayin_tarihi(o, ad):
    """Kütüphane sıralaması bu alana göre yapılır; eksikse sessizce eski bir tarih yazılmaz."""
    t = o.get('yayin_tarihi')
    if not (isinstance(t, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', t)):
        raise ValueError(f'{ad}: "yayin_tarihi" (YYYY-AA-GG) gerekli')
    return t


def kutu_html(k):
    """Yan kutu: bilgi | dikkat | kural | tanim | ipucu | hatirla (simgeli, renkli; stil.css "Özet kutuları")."""
    tur = k.get('tur') or k.get('tip', 'bilgi')
    if tur in ('onemli', 'dikkat'):
        tur = 'dikkat'
    elif tur in ('kavram', 'tanim'):
        tur = 'tanim'
    elif tur not in KUTU:
        tur = 'bilgi'
    metin = k.get('metin') or k.get('icerik') or k.get('aciklama', '')
    simge = f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">{SIMGE[tur]}</svg>'
    return (f'<aside class="ozet-kutu {tur}"><div class="kutu-bas"><span class="kutu-simge" aria-hidden="true">{simge}</span>'
            f'<strong>{e(k.get("baslik") or KUTU[tur])}</strong></div><p>{e(metin)}</p></aside>')


def paragraflar(liste):
    return ''.join(f'<p>{e(p)}</p>' for p in liste or [])


def tablo(t):
    if not t:
        return ''
    basliklar = t.get('basliklar') or t.get('sutunlar') or []
    bas = ''.join(f'<th>{e(b)}</th>' for b in basliklar)
    gov = ''.join('<tr>' + ''.join(f'<td>{e(h)}</td>' for h in s) + '</tr>' for s in t.get('satirlar', []))
    bas_html = f'<thead><tr>{bas}</tr></thead>' if bas else ''
    return f'<div class="ozet-tablo"><table>{bas_html}<tbody>{gov}</tbody></table></div>'


HARF = 'ABCDE'


def _geri(metin=''):
    return f'<p class="etk-geri" hidden><b></b><span>{e(metin) if metin else ""}</span></p>'


def etkinlik_html(liste, ozet_kimlik=''):
    """Etkinlikler (MEB kitabındaki bilgilerle): coktan | dy | eslestir | bosluk | ogretici. Davranış public/etkinlik.js'te."""
    import random
    parca = []
    for no, x in enumerate(liste, 1):
        tur, rnd = x.get('tur') or x.get('tip', ''), random.Random(no * 7919 + len(str(x)))
        bas = f'<p class="etk-soru"><span class="etk-no">{no}</span><span>{e(x.get("soru") or x.get("yonerge", ""))}</span></p>'
        if tur == 'coktan':
            sec = ''.join(f'<button type="button" class="etk-sec" data-i="{i}"><span class="etk-harf">{HARF[i]}</span><span>{e(s)}</span></button>'
                          for i, s in enumerate(x['secenekler']))
            dogru = x.get('dogru') if x.get('dogru') is not None else x.get('cevap', 0)
            parca.append(f'<li class="etk etk-coktan" data-dogru="{dogru}">{bas}<div class="etk-secenekler">{sec}</div>{_geri(x.get("aciklama"))}</li>')
        elif tur == 'dy':
            maddeler = x.get('ifadeler') or x.get('maddeler') or []
            satir = ''.join(f'<li class="etk-dy-satir" data-dogru="{"D" if (i.get("dogru") if i.get("dogru") is not None else (i.get("cevap") in ("D", True, "Doğru", "dogru"))) else "Y"}"><span class="etk-dy-metin">{e(i.get("metin") or i.get("ifade", ""))}</span>'
                            '<span class="etk-dy-dugmeler"><button type="button" data-c="D">Doğru</button><button type="button" data-c="Y">Yanlış</button></span>'
                            f'{_geri(i.get("aciklama"))}</li>' for i in maddeler)
            parca.append(f'<li class="etk etk-dy">{bas}<ul>{satir}</ul></li>')
        elif tur == 'eslestir':
            ciftler_ham = x.get('ciftler') or x.get('eslestirmeler') or []
            ciftler = [[c['sol'], c['sag']] if isinstance(c, dict) else c for c in ciftler_ham]
            sira = list(range(len(ciftler)))
            while sira == sorted(sira) and len(sira) > 1:
                rnd.shuffle(sira)
            # İçerik tek bir <span> içinde: düğme flex olduğu için kesir/kök kutucuklarıyla metin aksi hâlde tek satırda kalıp dar ekranda taşar.
            sol = ''.join(f'<button type="button" class="etk-sec" data-sol="{i}"><span>{e(a)}</span></button>' for i, (a, _) in enumerate(ciftler))
            sag = ''.join(f'<button type="button" class="etk-sec" data-sag="{i}"><span>{e(ciftler[i][1])}</span></button>' for i in sira)
            parca.append(f'<li class="etk etk-eslestir">{bas}<p class="etk-ipucu-kucuk">Soldan bir öğeye, sonra sağdaki eşine dokunun.</p>'
                         f'<div class="etk-sutunlar"><div class="etk-sutun">{sol}</div><div class="etk-sutun">{sag}</div></div>{_geri()}</li>')
        elif tur == 'bosluk':
            cumleler = x.get('cumleler') or x.get('maddeler') or []
            kelimeler = [c.get('cevap', '') for c in cumleler if c.get('cevap')] + x.get('fazla', [])
            sira = list(range(len(kelimeler))); rnd.shuffle(sira)
            cip = ''.join(
                f'<button type="button" class="etk-kelime" data-k="{i}" data-deger="{html.escape(re.sub(r"<[^>]+>", "", e(kelimeler[i])).strip(), quote=True)}">{e(kelimeler[i])}</button>'
                for i in sira
            )
            cumle = ''
            for c in cumleler:
                c_metin = c.get('metin') or c.get('cumle', '')
                on, _, arka = c_metin.partition('___')
                cev_html_raw = e(c.get('cevap', ''))
                cev_duz = html.escape(re.sub(r'<[^>]+>', '', cev_html_raw).strip(), quote=True)
                cev_html = html.escape(cev_html_raw, quote=True)
                cumle += (
                    f'<li>{e(on)}<button type="button" class="etk-bosluk-yer" '
                    f'data-cevap="{cev_duz}" data-cevap-html="{cev_html}" aria-label="Boşluk"></button>{e(arka)}</li>'
                )
            parca.append(f'<li class="etk etk-bosluk">{bas}<div class="etk-kelimeler">{cip}</div><ol class="etk-cumleler">{cumle}</ol>'
                         '<p class="etk-uyari" hidden>Önce bütün boşlukları doldurun.</p><button type="button" class="dugme etk-kontrol">Kontrol et</button>'
                         f'{_geri()}</li>')
        elif tur == 'ogretici':
            ip = ''.join(f'<p class="etk-ipucu" hidden><b>{k}. ipucu:</b> {e(s)}</p>' for k, s in enumerate(x.get('ipuclari', []), 1))
            ilk = '1. ipucunu göster' if x.get('ipuclari') else 'Cevabı göster'
            parca.append(f'<li class="etk etk-ogretici">{bas}{ip}<button type="button" class="dugme etk-ipucu-dugme">{ilk}</button>'
                         f'<p class="etk-cevap" hidden><b>Cevap:</b> {e(x.get("cevap", ""))}</p></li>')
    kimlik_attr = f' data-ozet-id="{ozet_kimlik}"' if ozet_kimlik else ''
    return (f'<section class="ozet-bolum" id="etkinlikler"{kimlik_attr}><div class="etk-bas"><h2>Etkinlikler</h2><p class="etk-puan"></p>'
            '<button type="button" class="dugme etk-sifirla">Baştan başla</button></div>'
            '<p class="etk-aciklama">Soruları çözün; her cevaptan sonra doğru mu yanlış mı olduğunu hemen göreceksiniz.</p>'
            f'<ol class="etk-liste">{"".join(parca)}</ol></section>')


def kartlar_html(o):
    """Eşleştirme çiftleri, bölüm kavram kutuları ve kısa örneklerden etkileşimli kavram kartları (flashcard) üretir."""
    kartlar = []
    gorulen = set()
    for x in o.get('etkinlikler', []):
        if (x.get('tur') or x.get('tip')) == 'eslestir':
            ciftler = x.get('ciftler') or x.get('eslestirmeler') or []
            for item in ciftler:
                sol = item.get('sol') if isinstance(item, dict) else item[0]
                sag = item.get('sag') if isinstance(item, dict) else item[1]
                if sol and sag and sol not in gorulen:
                    gorulen.add(sol)
                    kartlar.append((e(sol), e(sag)))
    for b in o.get('bolumler', []):
        if len(kartlar) >= 8:
            break
        k_tek = [b['kutu']] if b.get('kutu') else []
        k_cok = [k for k in b.get('kutular', []) if k not in k_tek]
        for k in k_tek + k_cok:
            if len(kartlar) >= 8:
                break
            bas = (k.get('baslik') or '').strip()
            met = (k.get('metin') or '').strip()
            if bas and met and bas not in KUTU.values() and bas not in gorulen and len(met) <= 220:
                gorulen.add(bas)
                kartlar.append((e(bas), e(met)))
    for x in o.get('ornekler', []):
        if len(kartlar) >= 8:
            break
        s, c = (x.get('soru') or '').strip(), (x.get('cevap') or '').strip()
        if s and c and s not in gorulen and len(s) <= 180 and len(c) <= 220:
            gorulen.add(s)
            kartlar.append((e(s), e(c)))
    for x in o.get('etkinlikler', []):
        if x.get('tur') == 'bosluk' and len(kartlar) < 8:
            cumleler = x.get('cumleler') or x.get('maddeler') or []
            for c in cumleler:
                cev = (c.get('cevap') or '').strip()
                met = (c.get('metin') or c.get('cumle') or '').strip()
                if cev and met and cev not in gorulen and len(kartlar) < 8:
                    gorulen.add(cev)
                    kartlar.append((e(met.replace('___', '……')), f'<b>{e(cev)}</b>'))
    if not kartlar:
        return ''
    veri = ''.join(
        f'<div class="fkart-oge" data-on="{html.escape(on, quote=True)}" data-arka="{html.escape(arka, quote=True)}"></div>'
        for on, arka in kartlar
    )
    ilk_on, ilk_arka = kartlar[0]
    return (
        '<section class="ozet-bolum ozet-kartlar-bolum" id="kartlar">'
        '<div class="etk-bas"><h2>Kavram Kartları</h2><p class="fkart-sayac"><b>1</b> / ' + str(len(kartlar)) + '</p>'
        '<div class="fkart-araclar"><button type="button" class="dugme fkart-ses" hidden>🔊 Seslendir</button>'
        '<button type="button" class="dugme fkart-karistir">🔀 Karıştır</button></div></div>'
        '<p class="etk-aciklama">Karta dokunarak arka yüzündeki açıklamayı görün; yön tuşlarıyla kartlar arasında geçiş yapın.</p>'
        '<div class="fkart-sahne">'
        '<button type="button" class="fkart" aria-label="Kartı çevir">'
        f'<span class="fkart-yuz fkart-on"><small class="fkart-etiket">Kavram / Soru · Çevirmek için dokunun ↻</small><span class="fkart-metin">{ilk_on}</span></span>'
        f'<span class="fkart-yuz fkart-arka"><small class="fkart-etiket">Açıklama / Cevap ↻</small><span class="fkart-metin">{ilk_arka}</span></span>'
        '</button>'
        '<div class="fkart-alt">'
        '<button type="button" class="dugme fkart-onceki">← Önceki kart</button>'
        '<div class="fkart-noktalar" role="tablist" aria-label="Kart seçimi"></div>'
        '<button type="button" class="dugme fkart-sonraki">Sonraki kart →</button>'
        '</div>'
        f'<div class="fkart-veri" hidden>{veri}</div>'
        '</div></section>'
    )


def sayfa_uret(o, dersler, icerikler, hafta_haritasi=None):
    ders_slug = o.get('ders', '')
    if ders_slug not in dersler['dersler']:
        base = o.get('ad', '')
        parts = base.split('-')
        if len(parts) >= 3 and '-'.join(parts[1:-1]) in dersler['dersler']:
            ders_slug = '-'.join(parts[1:-1])
            o['ders'] = ders_slug
    ad = dersler['dersler'].get(ders_slug, o.get('ders_adi', ders_slug))
    dosya = f'{o["sinif"]}-{o["ders"]}-hafta-{o["hafta"]}.html'
    ozet_kimlik = f'{o["sinif"]}-{o["ders"]}-{o["hafta"]}'
    baglar = [i for i in icerikler if i.get('sinif') == o['sinif'] and i.get('ders') == o['ders'] and i.get('tur') != 'Konu anlatımı']
    ilgili = ''.join(
        f'<li><a href="/{i.get("hazirla") or i.get("goruntule") or i.get("dosya") or ""}">{e(i["baslik"])}</a> <span>{e(i["tur"])}</span></li>'
        for i in baglar if i.get('hazirla') or i.get('goruntule') or i.get('dosya'))   # günlük plan: adların yazıldığı hazırlama sayfası
    bolumler = ''
    icindekiler_bag = []
    for no, b in enumerate(o['bolumler'], 1):
        # Metin ve tablo solda; görsel ve kutular yanda (geniş ekranda; dar ekranda alt alta)
        k_tek = [b['kutu']] if b.get('kutu') else []
        k_cok = [k for k in b.get('kutular', []) if k not in k_tek]
        kutular = k_tek + k_cok
        g_raw = b.get('gorsel')
        if isinstance(g_raw, dict):
            g_icerik = f'<img src="{html.escape(g_raw.get("dosya",""), quote=True)}" alt="{html.escape(g_raw.get("alt",""), quote=True)}" loading="lazy">'
        else:
            g_icerik = svg_gosterim(g_raw or '')
        gorsel_html = (
            f'<figure class="ozet-gorsel" tabindex="0" role="button" aria-label="Görseli tam ekran büyüt">'
            f'<button type="button" class="gorsel-buyut-btn" aria-label="Görseli tam ekran büyüt"><span aria-hidden="true">🔍</span><span>Büyüt</span></button>'
            f'{g_icerik}<figcaption class="gorsel-ipucu">🔍 Büyütmek için dokunun</figcaption></figure>'
            if g_icerik else ''
        )
        yan = gorsel_html + ''.join(kutu_html(k) for k in kutular)
        metin = paragraflar(b.get('metin')) + tablo(b.get('tablo'))
        baslik = e(b['baslik'])
        icindekiler_bag.append(f'<a href="#bolum-{no}" class="ic-bag"><span>{no}</span>{baslik}</a>')
        if '<' in baslik:   # h2 esnek kutu: kök/Arapça öğesi ayrı sütun olup 12px aralıkla kopmasın, başlık tek metin gibi kırılsın
            baslik = f'<span>{baslik}</span>'
        bolumler += (f'<section class="ozet-bolum konu{" yanli-bolum" if yan and metin else ""}" id="bolum-{no}"><h2 data-no="{no}">{baslik}</h2>'
                     f'<div class="bolum-govde"><div class="bolum-metin">{metin}</div>'
                     + (f'<div class="bolum-yan">{yan}</div>' if yan else '') + '</div></section>')
    def _ornek_gorsel(g_val):
        if not g_val:
            return ''
        if isinstance(g_val, dict):
            ic = f'<img src="{html.escape(g_val.get("dosya",""), quote=True)}" alt="{html.escape(g_val.get("alt",""), quote=True)}" loading="lazy">'
        else:
            ic = svg_gosterim(g_val)
        return f'<figure class="ozet-gorsel" tabindex="0" role="button" aria-label="Görseli tam ekran büyüt"><button type="button" class="gorsel-buyut-btn" aria-label="Görseli tam ekran büyüt"><span aria-hidden="true">🔍</span><span>Büyüt</span></button>{ic}<figcaption class="gorsel-ipucu">🔍 Büyütmek için dokunun</figcaption></figure>'

    ornekler = ''.join(
        f'<li class="ornek"><p class="ornek-soru"><span class="ornek-no">Örnek {n}</span>{e(x["soru"])}</p>'
        + _ornek_gorsel(x.get('gorsel'))
        + f'<details><summary>Cevabı göster</summary><p>{e(x.get("cevap") or x.get("cozum", ""))}</p></details></li>'
        for n, x in enumerate(o['ornekler'], 1))
    kartlar_bolum = kartlar_html(o)
    ozet = ''.join(f'<li>{e(x)}</li>' for x in o.get('ozet', []))
    ozet_son = f'      <section class="ozet-bolum ozet-son" id="kisaca"><h2>Kısaca</h2><ul class="kisaca">{ozet}</ul></section>' if ozet else ''
    ciktilar_ham = o.get('ciktilar') or o.get('kazanimlar') or o.get('ogrenme_ciktilari') or []
    if isinstance(ciktilar_ham, str):
        ciktilar_ham = [ciktilar_ham]
    ciktilar = ''.join(f'<li>{e(c)}</li>' for c in ciktilar_ham)
    ck = next((i for i in icerikler if i.get('tur') == 'Çalışma kâğıdı' and i.get('sinif') == o['sinif']
               and i.get('ders') == o['ders'] and i.get('hafta') == o['hafta']), None)
    ck_dugme = f'<a class="dugme" href="/{ck["goruntule"]}">Çalışma kâğıdı</a>' if ck else ''
    if o['ders'] == 'arapca' and o['sinif'] in (5, 6):
        ck_dugme += f'<a class="dugme" href="/arapca.html?s={o["sinif"]}">Harf ve kelime çalış</a>'
    if o['ders'] == 'matematik' and o['sinif'] == 7 and o['hafta'] == 8:
        ck_dugme += '<a class="dugme" href="/gorunum-atolyesi.html">🧊 3B Birim Küp Atölyesi</a>'

    # Hafta seçici şerit ve önceki/sonraki hafta kartları
    ders_haftalari = (hafta_haritasi or {}).get((o['sinif'], o['ders']), {})
    hafta_serit = ''
    hafta_alt_gecis = ''
    if ders_haftalari:
        haplar = ''.join(
            f'<a href="/ozet/{o["sinif"]}-{o["ders"]}-hafta-{h}.html" '
            f'class="hafta-hap{" etkin" if h == o["hafta"] else ""}" '
            f'data-ozet-id="{o["sinif"]}-{o["ders"]}-{h}" '
            + ('aria-current="page" ' if h == o["hafta"] else '')
            + f'title="{h}. Hafta: {html.escape(ders_haftalari[h], quote=True)}">'
            f'<span>{h}. Hafta</span></a>'
            for h in sorted(ders_haftalari)
        )
        hafta_serit = f'<nav class="ozet-haftalar" aria-label="Haftalar"><span class="haftalar-etiket">Haftalar:</span><div class="haftalar-liste">{haplar}</div></nav>'
        onceki_h = o['hafta'] - 1 if (o['hafta'] - 1) in ders_haftalari else None
        sonraki_h = o['hafta'] + 1 if (o['hafta'] + 1) in ders_haftalari else None
        if onceki_h or sonraki_h:
            sol_k = (
                f'<a class="hgecis-kart onceki" href="/ozet/{o["sinif"]}-{o["ders"]}-hafta-{onceki_h}.html">'
                f'<small>← Önceki hafta · {onceki_h}. Hafta</small><strong>{e(ders_haftalari[onceki_h])}</strong></a>'
                if onceki_h else '<span class="hgecis-kart bos"></span>'
            )
            sag_k = (
                f'<a class="hgecis-kart sonraki" href="/ozet/{o["sinif"]}-{o["ders"]}-hafta-{sonraki_h}.html">'
                f'<small>Sonraki hafta · {sonraki_h}. Hafta →</small><strong>{e(ders_haftalari[sonraki_h])}</strong></a>'
                if sonraki_h else '<span class="hgecis-kart bos"></span>'
            )
            hafta_alt_gecis = f'      <nav class="ozet-hafta-gecis" aria-label="Önceki ve sonraki hafta">{sol_k}{sag_k}</nav>'

    icindekiler_ek = '<a href="#ornekler" class="ic-bag"><span>★</span>Örnekler</a>'
    if kartlar_bolum:
        icindekiler_ek += '<a href="#kartlar" class="ic-bag"><span>🃏</span>Kartlar</a>'
    if o.get('etkinlikler'):
        icindekiler_ek += '<a href="#etkinlikler" class="ic-bag"><span>✓</span>Etkinlikler</a>'
    if ozet_son:
        icindekiler_ek += '<a href="#kisaca" class="ic-bag"><span>📌</span>Kısaca</a>'
    icindekiler_cubuk = (
        f'<nav class="ozet-ic-cubuk ders-{o["ders"]}" aria-label="Bu sayfada">'
        f'<div class="kap ic-cubuk-ic"><span class="ic-etiket">Bu sayfada:</span><div class="ic-baglar">{"".join(icindekiler_bag)}{icindekiler_ek}</div></div>'
        '</nav>'
    )

    sosyal_kutu = (
        '      <aside class="sosyal-davet" aria-label="Sosyal medya takip çağrısı">'
        '<div class="sd-sol"><span class="sd-simge" aria-hidden="true"><svg><use href="#s-instagram"/></svg></span><div>'
        f'<strong>{o["sinif"]}. sınıf {e(ad)} bilgi kartları ve yazılı serileri için Instagram\'dayız!</strong>'
        f'<p>{o["sinif"]}. sınıf konu özeti kartlarını, yazılıya hazırlık karusellerini ve yeni çalışma kâğıtlarını kaçırmamak için <b>@derskutusuinfo</b> hesabımızı takip edin.</p>'
        '</div></div><div class="sd-eylemler">'
        '<a class="dugme sd-ig" href="https://www.instagram.com/derskutusuinfo/" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#s-instagram"/></svg><span>@derskutusuinfo · Takip et</span></a>'
        '<a class="dugme sd-fb" href="https://www.facebook.com/derskutusuinfo" target="_blank" rel="noopener"><svg aria-hidden="true"><use href="#s-facebook"/></svg><span>Facebook</span></a>'
        '</div></aside>'
    )
    govde = f'''  <div class="okuma-cubuk" aria-hidden="true"><i id="okuma-ilerleme"></i></div>
  <section class="sayfa-bas ozet-bas ders-{o["ders"]}" data-ozet-kimlik="{ozet_kimlik}">
    <div class="kap">
      <nav class="yol" aria-label="Konum"><a href="/">Ana sayfa</a><span aria-hidden="true">/</span><a href="/ogrenci.html">Öğrenci</a><span aria-hidden="true">/</span><a href="/ogrenci.html?sinif={o["sinif"]}">{o["sinif"]}. sınıf</a><span aria-hidden="true">/</span><a href="/ogrenci.html?sinif={o["sinif"]}&amp;ders={o["ders"]}">{e(ad)}</a><span aria-hidden="true">/</span><span>{o["hafta"]}. hafta</span></nav>
      {hafta_serit}
      <p class="ust-baslik">{o["sinif"]}. sınıf · {e(ad)} · {o["hafta"]}. hafta ({e(o["tarih"])})</p>
      <h1>{e(o["konu"])}</h1>
      <p>{e(o["unite"])} teması · Konu özeti</p>
      <div class="g-dugmeler y-ust"><button class="dugme ana" type="button" onclick="window.kalemAc &amp;&amp; window.kalemAc()"><span aria-hidden="true">✎</span>Kalemle yaz</button><button class="dugme" type="button" onclick="window.ozetSunumAc &amp;&amp; window.ozetSunumAc()"><span aria-hidden="true">🖥️</span>Sunum modu</button><button class="dugme" type="button" onclick="window.ozetYazdir ? window.ozetYazdir() : window.print()"><span aria-hidden="true">🖨️</span>Yazdır / PDF</button><button class="dugme" type="button" onclick="document.querySelectorAll('.ornek details').forEach(d=&gt;d.open=!d.open)">Bütün cevapları aç/kapat</button>{'<a class="dugme" href="#kartlar">🃏 Kavram kartları</a>' if kartlar_bolum else ''}{'<a class="dugme" href="#etkinlikler">Etkinlikler</a>' if o.get('etkinlikler') else ''}{ck_dugme}</div>
    </div>
  </section>
  {icindekiler_cubuk}
  <article class="bolum ozet ders-{o["ders"]}" data-ozet-kimlik="{ozet_kimlik}">
    <div class="kap ozet-ic">
      <div class="ozet-ust"><aside class="ozet-cikti"><strong>Öğrenme çıktısı</strong><ul>{ciktilar}</ul></aside>
      <div class="ozet-giris-kart"><span class="giris-etiket">Bu hafta</span><p class="ozet-giris">{e(o.get('giris') or f"{o.get('unite', '')} kapsamında {o.get('konu', '')} konusunu, temel kavramlarını, çözümlü örneklerini ve etkileşimli etkinliklerini bu özette bulabilirsiniz.")}</p></div></div>
      {bolumler}
      <section class="ozet-bolum" id="ornekler"><h2>Örnekler</h2><ol class="ornekler">{ornekler}</ol></section>
      {kartlar_bolum}
      {etkinlik_html(o['etkinlikler'], ozet_kimlik) if o.get('etkinlikler') else ''}
{ozet_son}
{sosyal_kutu}
{hafta_alt_gecis}
      {f'<section class="ozet-bolum ozet-ilgili"><h2>Bu dersin öteki kaynakları</h2><ul>{ilgili}</ul></section>' if ilgili else ''}
    </div>
  </article>'''
    baslik = f'{o["sinif"]}. Sınıf {ad} {o["hafta"]}. Hafta: {o["konu"]}'
    aciklama = f'{o["sinif"]}. sınıf {ad} {o["hafta"]}. hafta konu özeti: {o["konu"]}. Çözümlü örnekler ve cevaplar.'
    yt = yayin_tarihi(o, dosya)
    sema_ek = [
        {
            '@type': 'LearningResource',
            '@id': f'https://derskutusu.com/ozet/{dosya}#kaynak',
            'url': f'https://derskutusu.com/ozet/{dosya}',
            'name': baslik,
            'headline': baslik,
            'description': aciklama,
            'inLanguage': 'tr-TR',
            'isAccessibleForFree': True,
            'learningResourceType': ['Konu Özeti', 'Çözümlü Örnekler', 'Etkileşimli Etkinlik'],
            'educationalLevel': f'{o["sinif"]}. Sınıf',
            'about': [ad, o['unite'], o['konu']],
            'datePublished': yt,
            'author': {'@id': 'https://derskutusu.com/#kurum'},
            'publisher': {'@id': 'https://derskutusu.com/#kurum'},
        },
        {
            '@type': 'BreadcrumbList',
            '@id': f'https://derskutusu.com/ozet/{dosya}#konum',
            'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Ana sayfa', 'item': 'https://derskutusu.com/'},
                {'@type': 'ListItem', 'position': 2, 'name': 'Öğrenci', 'item': 'https://derskutusu.com/ogrenci.html'},
                {'@type': 'ListItem', 'position': 3, 'name': f'{o["sinif"]}. Sınıf', 'item': f'https://derskutusu.com/ogrenci.html?sinif={o["sinif"]}'},
                {'@type': 'ListItem', 'position': 4, 'name': ad, 'item': f'https://derskutusu.com/ogrenci.html?sinif={o["sinif"]}&ders={o["ders"]}'},
                {'@type': 'ListItem', 'position': 5, 'name': f'{o["hafta"]}. Hafta: {o["konu"]}', 'item': f'https://derskutusu.com/ozet/{dosya}'},
            ],
        },
    ]
    (PUBLIC / 'ozet').mkdir(exist_ok=True)
    betik = ('etkinlik.js',)
    (PUBLIC / 'ozet' / dosya).write_text(_sayfa.sayfa(f'ozet/{dosya}', baslik, aciklama, govde, betik, sema_ek=sema_ek), encoding='utf-8')
    return {'sinif': o['sinif'], 'ders': o['ders'], 'tur': 'Konu anlatımı', 'kitle': 'ogrenci', 'baslik': baslik,
            'aciklama': f'{o["unite"]}: {o["konu"]}. Konu özeti, {len(o["ornekler"])} örnek ve cevapları' + (f', {len(o["etkinlikler"])} etkileşimli etkinlik' if o.get('etkinlikler') else '') + '; akıllı tahtada kalemle yazılabilir.',
            'goruntule': f'ozet/{dosya}', 'kaynak': 'Ders Kutusu', 'hafta': o['hafta'], 'tarih': yt}


def main():
    _sayfa.main()   # iç sayfalar da yenilenir (idempotent)
    dersler = json.loads((PUBLIC / 'veri' / 'dersler.json').read_text(encoding='utf-8'))
    veri = json.loads((PUBLIC / 'veri' / 'icerikler.json').read_text(encoding='utf-8'))
    icerikler = [i for i in veri['icerikler'] if i.get('tur') != 'Konu anlatımı' or not str(i.get('goruntule', '')).startswith('ozet/')]
    tum_dosyalar = [json.loads(f.read_text(encoding='utf-8')) for f in sorted((ARACLAR / 'ozetler').glob('*.json'))]
    hafta_haritasi = {}
    for o in tum_dosyalar:
        hafta_haritasi.setdefault((o['sinif'], o['ders']), {})[o['hafta']] = o['konu']
    yeni = [sayfa_uret(o, dersler, icerikler, hafta_haritasi) for o in tum_dosyalar]
    veri['icerikler'] = icerikler + yeni
    (PUBLIC / 'veri' / 'icerikler.json').write_text(json.dumps(veri, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    harita = (PUBLIC / 'sitemap.xml').read_text(encoding='utf-8')
    harita = re.sub(r'\s*<url><loc>https://derskutusu\.com/ozet/[^<]+</loc></url>', '', harita)
    ek = ''.join(f'\n  <url><loc>https://derskutusu.com/{y["goruntule"]}</loc></url>' for y in yeni)
    (PUBLIC / 'sitemap.xml').write_text(harita.replace('\n</urlset>', ek + '\n</urlset>'), encoding='utf-8')
    print(f'{len(yeni)} konu özeti üretildi')


if __name__ == '__main__':
    main()

