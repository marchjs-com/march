`ProgressRing`, tek bir puanı saat yönünde dolan bir halka olarak, ortasında sayıyla gösterir: 100 üzerinden 72,
tamamlanmış bir profil, bir sınav sonucu, %83 dolu bir disk. Küçüktür (varsayılan 64 px), veri dizisi gerektirmez ve
rengini düzeye göre değiştirir; "düşük", "orta" ve "yüksek" sayı okunmadan önce görünür. Halkayı birden çok renkle,
geçişli ya da parçalı da çizebilir.

## Ne zaman kullanılır

- Göze çarpması gereken tek bir puan ya da yüzde: **ProgressRing**.
- Bir işin çizgi boyunca ilerlemesi (form ya da liste öğesinin parçası olarak): **Progress** çubuğu.
- Aralıklı hedefe göre bir ölçü: **BulletChart**; bir bütünün payları: **PieChart**.
- Yan yana çok sayıda böyle puan, iç içe halkalar olarak: **RadialBarChart**.

## Nasıl çalışır

`ProgressRing` bir veri grafiği değildir: `value` ve `max` alır, bir iz dairesi ve bir değer dairesi olan bir SVG çizer
(araç ipucu, gösterge ya da gizli tablo yoktur). Bir kez çalışır; `value`, `max`, `size` ve diğerleri düz değer ya da
sinyal / fonksiyon alır (`value={$score}`), değişince yalnızca halka güncellenir.

- **Değer.** `value`, 0 ile `max` (varsayılan 100) arasına sıkıştırılır; eksik ya da sayı olmayan değer 0'dır. `max`
  "tam" puandır: `value={7} max={10}` %70 doldurur.
- **Düzeyler.** Halka, `max`'ın yüzdesine göre `m-ring-low`, `m-ring-mid` ya da `m-ring-high` sınıfını alır:
  `thresholds`'ın ilk sınırının altı düşük, ikincinin altı orta, gerisi yüksektir (varsayılan `[50, 80]`: %50'nin altı düşük,
  %50–80 orta, %80 ve üstü yüksek). Tema düzeyleri `--m-ring-low`, `--m-ring-mid` ve `--m-ring-high` özel özellikleriyle
  renklendirir; yeniden biçimlemek için bunları değiştir. Düşük olanın iyi olduğu bir puan (hata sayısı) kendi `color`'ını
  ister.
- **Renk.** `color` bir tema belirteci alır (`"brand-blue"`, `"success"`, `"cat-3"`…) ve halkayı düzeyden bağımsız o renge
  boyar. `colors` birden çok renk boyar: `"brand"` (dört HADİ rengi; HADİ temasının varsayılanı), bir belirteç listesi ya
  da `"single"` (çok renkli bir temada bile tek renk). `paint` biçimi seçer: `"gradient"` (varsayılan; halka boyunca
  süpürme geçişi), `"segments"` (eşit parçalar) ya da `"cycle"` (renkler halkanın çevresinde akar).
- **Boyut.** `size` px cinsinden çaptır (varsayılan 64), `thickness` halka kalınlığıdır (varsayılan 8). Ortadaki sayı
  sabit 16 px boyundadır; çok küçük ya da büyük bir halka için `.m-ring-text`'i yeniden biçimle.
- **Sayı.** Ortada değer tam sayıya yuvarlanmış olarak ya da `format` ile (boru adı, `[boru, ...arg]` ya da yazı döndüren
  bir fonksiyon) biçimlenmiş olarak görünür. Halka dolarken sayı da onunla sayar; son değerden fazla ondalık göstermez.
- **Hareket.** Halka animasyon motorunda değerine doğru dolar ve sayı sayar (ilk çizimde 0'dan); `animate={false}` doğrudan
  değere atlar, bir easing adı ya da `{ duration, easing, delay, enter, update }` ayarlar. Azaltılmış harekette değer
  bir anda görünür.

## Prop'lar

- `value`, `max` — puan ve tam puan (varsayılan 100).
- `size`, `thickness` — px cinsinden geometri (varsayılan 64 ve 8).
- `thresholds` — `[düşük, yüksek]` yüzde sınırları (varsayılan `[50, 80]`).
- `color`, `colors`, `paint` — renk.
- `format` — ortadaki sayının biçimi (varsayılan: yuvarlanmış).
- `label` — erişilebilir ad (varsayılan "Score"). Halka `role="img"` taşır ve etiketi "Score: 72 of 100" olur.
- `animate` — `true` (varsayılan, yay), `false`, bir easing adı ya da seçenek nesnesi.

## Olaylar

Yok. `ProgressRing` yalnızca bir değer gösterir. Tıklanabilir bir şey için onu bir düğmenin ya da bağlantının içine koy.

## Örnek

```tsx
import { ProgressRing } from "march/charts";

function Profile() {
  let $filled = 3;
  const total = 5;
  return (
    <div>
      <ProgressRing
        value={$filled} max={total} size={96} thickness={10}
        format={(v: number) => `${v}/${total}`} label="Profile completeness"
      />
      <button on:click={() => ($filled = Math.min(total, $filled + 1))}>Complete a step</button>

      {/* Fixed colour and custom limits: a disk usage ring where fuller means worse */}
      <ProgressRing value={86} color="danger" thresholds={[70, 90]} label="Disk usage" />
    </div>
  );
}
```

## Erişilebilirlik ve klavye

Halka, "<etiket>: <değer> of <max>" adlı bir `<svg role="img">`'dir (içindeki sayı iki kez okunmasın diye ekran
okuyuculardan gizlenir). Etkileşimli değildir; odaklanacak bir şey yoktur. Anlamı yalnızca renk taşımaz: sayı hep çizilir,
bu yüzden `format`'ı bilgilendirici tut.

## Sık yapılan hatalar

- 0 ile 1 arası değer verip `max`'ı 100 bırakmak: 0.8 puanı %0.8 çizer. `max={1}` ver ya da çarp.
- "Düşük olan iyi" puanlarda düzey renklerinin tersleneceğini beklemek: düzeyler terslenmez; `color` ver ya da
  `--m-ring-*` özelliklerini değiştir.
- `thickness`'ı boyutun yarısından büyük yapmak: halka diske döner.
