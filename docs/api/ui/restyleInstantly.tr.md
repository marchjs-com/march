`restyleInstantly(change, options?)` sayfa genelindeki bir görünüm değişikliğini (renk teması, açık / koyu, vurgu rengi)
tek adımda uygular. Onsuz, rengine, arka planına ya da gölgesine CSS geçişi tanımlanmış her öğe tema değişkenleri
değiştiği anda kendi geçişini başlatırdı: gerçek bir sayfada bu aynı anda yüzlerce geçiş demektir; tarayıcı birkaç yüz
milisaniye takılır, sayfa düzensizce solar. Tema ayarlayıcıları (`setTheme`, `setColorTheme`, `setAccent`) zaten bunu
kullanır; senin kendi kodun bütün sayfanın görünümünü değiştirdiğinde ona ihtiyacın olur.

## Ne zaman kullanılır

- `<html>` üzerindeki tema değişkenlerini yeniden yazan kendi ayarın ("yüksek karşıtlık" anahtarı, özel marka rengi
  seçici, CSS değişkeni olarak yazılan yazı boyutu ölçeği): yazmayı **restyleInstantly** ile sar.
- Hazır bir temaya, açık / koyuya ya da bir vurguya geçmek: **setColorTheme**, **setTheme** ya da **setAccent** çağır;
  bunlar zaten onu kullanır.
- Değişikliğin çevresinde bir geçiş (dalga, solma): **setRestyleTransition** ile bir tane kaydet (ya da `march/motion`'dan
  `installThemeWave()`); `restyleInstantly` onu senin için çalıştırır.
- Tek bir bileşenin görünümünü değiştirmek: gerek yok; takılmaya yalnızca sayfa genelindeki yeniden boyamalar yol açar.

## Nasıl çalışır

1. Kök öğeyi `data-m-restyling` ile işaretler. March'ın CSS'i bu öznitelik varken her öğedeki geçişleri kapatır.
2. Senin `change` fonksiyonunu çalıştırır, sonra kökün hesaplanmış bir stilini okur; bu, tarayıcının yeni değerleri
   geçişler kapalıyken tek bir stil adımında almasını sağlar.
3. Bir sonraki görevde (`setTimeout(…, 0)`) özniteliği kaldırır; böylece sonraki üzerine gelme ve durum değişiklikleri
   yine normal canlanır.

`setRestyleTransition` ile bir geçiş kaydedildiyse (ve `options.transition` `false` değilse), 1–3. adımlar onun içinde
çalışır: yeni görünümün ne zaman ineceğine geçiş karar verir (örneğin bir View Transition içinde). Geçiş hata fırlatırsa
ya da hiç geri çağırmazsa değişikliğin yine tam bir kez çalışır. Belge yoksa (sunucu, testler) `change` doğrudan çalışır.

## Parametreler

- `change` — yeni görünümü yazan fonksiyon (`<html>`'e sınıf ya da öznitelik koymak, CSS değişkenleri yazmak, stil
  dosyası değiştirmek). Tam bir kez çalışır.
- `options.transition` — `false` kayıtlı sayfa geçişini atlar: değişiklik geçişler kapalıyken hemen iner. Varsayılan:
  kayıtlı bir geçiş varsa o kullanılır.

## Dönüş değeri

Yok. Döndüğünde değişiklik uygulanmış (ya da kayıtlı geçişe verilmiş) olur.

## Örnek

```tsx
import { restyleInstantly, Toggle } from "march/ui";

function HighContrastSwitch() {
  let $on = document.documentElement.classList.contains("high-contrast");
  const set = (on: boolean) => {
    $on = on;
    // one style pass, no burst of color transitions across the page
    restyleInstantly(() => document.documentElement.classList.toggle("high-contrast", on));
  };
  return <Toggle value={$on} onChange={(v) => set(!!v)} label="High contrast" />;
}
```

## Sık yapılan hatalar

- Tema değişkenlerini doğrudan değiştirmek: her kart, düğme ve giriş alanı kendi başına solar, sayfa takılır.
  Değişikliği sar.
- `change` içinde asenkron iş yapmak (bir stil dosyasını beklemek): değişiklik indiğinde geçişler yeniden açılmıştır.
  Önce yükle, sonra eşzamanlı geçişle `restyleInstantly` çağır.
- Hazır bir ayarlayıcıyı sarmak (`restyleInstantly(() => setColorTheme("night"))`): ayarlayıcı bunu zaten yapar; dıştaki
  çağrı yalnızca ikinci bir adım ekler.
