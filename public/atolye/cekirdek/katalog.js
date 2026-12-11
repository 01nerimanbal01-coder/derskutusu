/* ==========================================================================
   Mustafa Fatih Bal • İnteraktif Matematik Atölyeleri Kataloğu (MEB TYMM)
   7. Sınıf Matematik — 7 Tema · 30 Öğrenme Çıktısı (MAT.7.1.1 – MAT.7.7.3)
   ========================================================================== */

window.MFB_KATALOG = {
  sinif7: {
    baslik: '7. Sınıf Matematik · MEB TYMM Öğrenme Çıktıları',
    temalar: [
      { id: 't1', ad: '1. Tema: Sayılar ve Nicelikler', renk: '#1d70d4' },
      { id: 't2', ad: '2. Tema: Cebirsel Düşünme ve Değişimler', renk: '#6757d6' },
      { id: 't3', ad: '3. Tema: Dönüşüm', renk: '#d9681e' },
      { id: 't4', ad: '4. Tema: Geometrik Nicelikler', renk: '#118a61' },
      { id: 't5', ad: '5. Tema: Geometrik Şekiller', renk: '#0c8c9d' },
      { id: 't6', ad: '6. Tema: İstatistiksel Araştırma Süreci', renk: '#be3b67' },
      { id: 't7', ad: '7. Tema: Veriden Olasılığa', renk: '#b57b10' }
    ],
    ciktilar: [
      // 1. TEMA: SAYILAR VE NİCELİKLER
      { kod: 'MAT.7.1.1', tema: 't1', kisa: 'Doğal, Tam ve Rasyonel Sayılar', aciklama: 'Gerçek yaşam ya da matematiksel durumlarda doğal sayı, tam sayı ve rasyonel sayıları yorumlayabilme', tur: 'Sayı Doğrusu', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.2', tema: 't1', kisa: 'Rasyonel Sayıların Ondalık Gösterimi', aciklama: 'Gerçek yaşam durumlarında rasyonel sayıların ondalık gösterimlerini yansıtabilme', tur: 'Ondalık Makinesi', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.3', tema: 't1', kisa: 'Rasyonel Sayıları Karşılaştırma ve Sıralama', aciklama: 'Rasyonel sayıların karşılaştırma ve sıralama ilişkilerini yorumlayabilme', tur: 'Sayı Doğrusu Büyüteci', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.4', tema: 't1', kisa: 'Rasyonel Sayılarla İşlem Problemleri', aciklama: 'Rasyonel sayılar ve işlemler içeren gerçek yaşam problemlerini çözebilme', tur: 'Çok Adımlı Pano', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.5', tema: 't1', kisa: 'Oran İlişkileri', aciklama: 'Gerçek yaşam durumları üzerinden oran ilişkileri hakkında muhakeme yapabilme', tur: 'Karışım & Ölçek', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.6', tema: 't1', kisa: 'Orantılı Durumları Yorumlama', aciklama: 'Gerçek yaşam durumları üzerinden orantılı durumları yorumlayabilme', tur: 'Orantı Laboratuvarı', durum: 'yakinda', url: null },
      { kod: 'MAT.7.1.7', tema: 't1', kisa: 'Doğru Orantı Problemleri', aciklama: 'Gerçek yaşam durumları üzerinden doğru orantılı durumlara ilişkin problemleri çözebilme', tur: 'Doğru Orantı Grafik', durum: 'yakinda', url: null },

      // 2. TEMA: CEBİRSEL DÜŞÜNME VE DEĞİŞİMLER
      { kod: 'MAT.7.2.1', tema: 't2', kisa: 'Cebirsel İfadelerle İşlemler', aciklama: 'Cebirsel ifadelerle toplama, çıkarma ve bir rasyonel sayıyla çarpma işlemlerini yorumlayabilme', tur: 'Cebir Karoları', durum: 'yakinda', url: null },
      { kod: 'MAT.7.2.2', tema: 't2', kisa: 'Denklem ve Eşitsizlik Problemleri', aciklama: 'Birinci dereceden bir bilinmeyenli denklem ve eşitsizlik içeren gerçek yaşam problemlerini çözebilme', tur: 'Denge Terazisi', durum: 'yakinda', url: null },
      { kod: 'MAT.7.2.3', tema: 't2', kisa: 'Sayılar ve Özelliklerini İspatlama', aciklama: 'Sayılar ve özelliklerini içeren ispatlara ilişkin matematiksel muhakeme yapabilme', tur: 'Nokta Modeli İspat', durum: 'yakinda', url: null },
      { kod: 'MAT.7.2.4', tema: 't2', kisa: 'Cebirsel Süreçlerde Algoritma', aciklama: 'Temel aritmetik ve cebirsel ifadelerle işlem içeren durumlardaki süreci algoritma ifade yöntemleriyle yapılandırabilme', tur: 'Akış Şeması Kurucu', durum: 'yakinda', url: null },

      // 3. TEMA: DÖNÜŞÜM
      { kod: 'MAT.7.3.1', tema: 't3', kisa: 'Yansıma Dönüşümü & Ayna Katlama', aciklama: 'Şekillerin yansıma dönüşümü altındaki görüntülerinin oluşturulmasına dair çıkarım yapabilme', tur: '2B Dinamik Ayna', durum: 'hazir', url: '/atolye/mat-7-3-1.html', yerel: 'atolye/mat-7-3-1.html', ozet: '/ozet/7-matematik-hafta-17.html' },
      { kod: 'MAT.7.3.2', tema: 't3', kisa: 'Orta Dikme ve Açıortay İnşası', aciklama: 'Yansıma dönüşümündeki deneyimlerini orta dikme ve açıortay inşasına yansıtabilme', tur: 'Pergel & Cetvel', durum: 'yakinda', url: null },

      // 4. TEMA: GEOMETRİK NİCELİKLER
      { kod: 'MAT.7.4.1', tema: 't4', kisa: '3B Birim Küp Görünüm Atölyesi', aciklama: 'Eş küplerle oluşturulan yapılar ile görünümleri arasındaki ilişkiyi çözümleyebilme', tur: '3B WebGL + 2B İzdüşüm', durum: 'hazir', url: '/gorunum-atolyesi.html', yerel: '../MFB-7S-MAT-GORUNUMLER-ATOLYESI-111220261555/web/index.html', ozet: '/ozet/7-matematik-hafta-8.html' },
      { kod: 'MAT.7.4.2', tema: 't4', kisa: '3B Dikdörtgenler Prizması: Açınım & Yüzey Alanı', aciklama: 'Dikdörtgenler prizmasının yüzey alanını farklı açınımlarla yorumlayabilme ve paket kâğıdı tasarrufu', tur: '3B Canlı Katla-Aç', durum: 'hazir', url: '/atolye/mat-7-4-2.html', yerel: 'atolye/mat-7-4-2.html', ozet: '/ozet/7-matematik-hafta-9.html' },
      { kod: 'MAT.7.4.3', tema: 't4', kisa: 'Prizma Hacmini Eş Nesnelerle Yorumlama', aciklama: 'Dikdörtgenler prizmasının hacmini eş nesneler (birim küpler) aracılığıyla yorumlayabilme', tur: '3B Hacim Doldurma', durum: 'hazir', url: '/atolye/mat-7-4-4.html', yerel: 'atolye/mat-7-4-4.html', ozet: '/ozet/7-matematik-hafta-9.html' },
      { kod: 'MAT.7.4.4', tema: 't4', kisa: '3B Hacim Doldurma & V = a·b·c Bağıntısı', aciklama: 'Birim küpleri katman katman sayarak dikdörtgenler prizmasının hacim bağıntısını değerlendirebilme', tur: '3B Katman & TYMM En Az Alan', durum: 'hazir', url: '/atolye/mat-7-4-4.html', yerel: 'atolye/mat-7-4-4.html', ozet: '/ozet/7-matematik-hafta-10.html' },
      { kod: 'MAT.7.4.5', tema: 't4', kisa: 'Hacim ve Sıvı Ölçme Birimleri', aciklama: 'Hacim ölçme birimleri (m³, dm³, cm³) ile sıvı ölçme birimleri (L, mL) arasındaki ilişkileri değerlendirebilme', tur: 'Sıvı Aktarım Simülatörü', durum: 'yakinda', url: null },
      { kod: 'MAT.7.4.6', tema: 't4', kisa: 'Günlük Hayat Yüzey Alanı & Hacim Problemleri', aciklama: 'Günlük hayat durumlarında dikdörtgenler prizmalarıyla modellenen cisimlerin yüzey alanı ve hacmine yönelik problem çözebilme', tur: '3B Depo/Akvaryum Sahnesi', durum: 'yakinda', url: null },
      { kod: 'MAT.7.4.7', tema: 't4', kisa: 'Dairenin Alan Bağıntısı (πr² İspatı)', aciklama: 'Dikdörtgen ve paralelkenar alan deneyimlerini dairenin alan bağıntısına yansıtabilme', tur: 'Dilim Kes-Yapıştır', durum: 'yakinda', url: null },
      { kod: 'MAT.7.4.8', tema: 't4', kisa: 'Daire Diliminin Alanı ve Merkez Açı', aciklama: 'Merkez açı ve yay uzunluğu ilişkisinden daire diliminin alanına analojik akıl yürütebilme', tur: 'Açı Kaydırıcılı Dilim', durum: 'yakinda', url: null },
      { kod: 'MAT.7.4.9', tema: 't4', kisa: 'Eşkenar Dörtgen ve Yamuğun Alanı', aciklama: 'Eşkenar dörtgen ve yamuğun alan bağıntılarına dair kes-yapıştır çıkarımı yapabilme', tur: 'Geometrik Dönüşüm İspatı', durum: 'yakinda', url: null },
      { kod: 'MAT.7.4.10', tema: 't4', kisa: 'Daire, Eşkenar Dörtgen ve Yamuk Alan Problemleri', aciklama: 'Günlük hayat durumlarında daire, daire dilimi, eşkenar dörtgen ve yamuğun alanına ilişkin problem çözebilme', tur: 'Çokgen Alan Sahnesi', durum: 'yakinda', url: null },

      // 5. TEMA: GEOMETRİK ŞEKİLLER
      { kod: 'MAT.7.5.1', tema: 't5', kisa: 'Üçgende Kenarortay, Açıortay ve Yükseklik', aciklama: 'Matematiksel araç ve teknolojiden yararlanarak üçgende kenarortayı, açıortayı ve yüksekliği çözümleyebilme', tur: 'Dinamik Üçgen & Katlama', durum: 'yakinda', url: null },
      { kod: 'MAT.7.5.2', tema: 't5', kisa: 'Orta Dikmeden Üçgende Kenarortay İnşası', aciklama: 'Orta dikme inşasına yönelik deneyimlerini üçgende kenarortay inşasına yansıtabilme', tur: 'Pergel & Cetvel İnşası', durum: 'yakinda', url: null },

      // 6. TEMA: İSTATİSTİKSEL ARAŞTIRMA SÜRECİ
      { kod: 'MAT.7.6.1', tema: 't6', kisa: 'Veri Dağılımları, Histogram & Merkezi Eğilim', aciklama: 'Kategorik veya nicel (sürekli) veri ile çalışabilme ve veriye dayalı karar verebilme', tur: 'Canlı Grafik & Ortalama', durum: 'yakinda', url: null },
      { kod: 'MAT.7.6.2', tema: 't6', kisa: 'İstatistiksel Sonuç ve Yorumları Tartışma', aciklama: 'Başkaları tarafından oluşturulan istatistiksel sonuç veya yorumları (yanıltıcı grafik/yanlılık) tartışabilme', tur: 'Yanıltıcı Grafik Dedektifi', durum: 'yakinda', url: null },

      // 7. TEMA: VERİDEN OLASILIĞA
      { kod: 'MAT.7.7.1', tema: 't7', kisa: 'Olay ve Tümleyeninin Olasılığı', aciklama: 'Bir olayın ve tümleyeninin olasılığına ilişkin tümevarımsal akıl yürütebilme', tur: 'Tümleyen Çubuğu & Torba', durum: 'yakinda', url: null },
      { kod: 'MAT.7.7.2', tema: 't7', kisa: 'Eşit Olasılıklı Olaylar', aciklama: 'Aynı deneye ait olayların eşit olasılıklı olma durumlarını değerlendirebilme', tur: 'Çark & Zar Tasarımcısı', durum: 'yakinda', url: null },
      { kod: 'MAT.7.7.3', tema: 't7', kisa: 'Ayrık ve Ayrık Olmayan Olaylar', aciklama: 'Olayları ayrık olma ve ayrık olmama durumlarına göre sınıflandırabilme', tur: 'Etkileşimli Venn Masası', durum: 'yakinda', url: null }
    ]
  }
};
