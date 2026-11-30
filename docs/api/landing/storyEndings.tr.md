`storyEndings`, dallanan bir hikâyenin tüm sonlarını listeler: seçimi olmayan ve başlangıç pasajından ulaşılabilen
pasajların kimlikleri. `BranchingStory` kaç son olduğunu bilmek için onu bir kez çağırır ("Endings found: 1 / 3"). Kendi
ilerleme göstergenizi çizmek, hikâyenin çıkmaz dalı olmadığını test etmek ya da her sona ulaşılabildiğini denetlemek için
siz de çağırabilirsiniz.

## Ne zaman kullanılır

- Yazdığınız bir hikâyenin sonlarını saymak ya da listelemek: **storyEndings**.
- Hikâyenin yanında okuyucunun ilerlemesini kendiniz çizmek: aynı `passages` ve `start` ile çağırın.
- Bir `BranchingStory` çizmek için gerekmez; bileşen bunu sizin yerinize yapar.

## Nasıl çalışır

Hikâyeyi `start`'tan genişlik öncelikli dolaşır ve her seçimin `to` değerini izler. Gördüğü pasajları hatırlar; bu yüzden
döngüler (geriye giden bir seçim) sonsuza kadar sürmez, ve `passages` içinde bulunmayan kimlikleri atlar. Ulaşılabilen ve
`choices`'ı olmayan (eksik ya da boş) pasaj bir sondur ve sonuca eklenir. Sıra, dolaşmanın okuma sırasıdır; `passages`
anahtarlarının sırası değildir. Hiçbir yolun ulaşmadığı pasajlar raporlanmaz.

## Parametreler

- `passages` — hikâyenin pasajları, kimliğe göre anahtarlı bir nesne (`BranchingStory`'ye verdiğinizle aynı değer).
- `start` — dolaşmaya başlanacak kimlik.

## Dönüş değeri

Son kimliklerinden oluşan bir `string[]`; başlangıç yoksa ya da hiçbir şey sonlanmıyorsa boştur.

## Örnek

```tsx
import { storyEndings, type StoryPassage } from "march/landing";

const passages: Record<string, StoryPassage> = {
  intro: { body: "Door or window?", choices: [{ label: "Door", to: "hall" }, { label: "Window", to: "garden" }] },
  hall: { body: "A long hall.", choices: [{ label: "Back", to: "intro" }, { label: "Onward", to: "treasure" }] },
  garden: { body: "A quiet garden.", ending: "Peace" },
  treasure: { body: "Gold!", ending: "Riches" },
  attic: { body: "Nobody comes here.", ending: "Forgotten" },
};

// "attic" is unreachable from "intro", so it is not counted
console.log(storyEndings(passages, "intro")); // ["garden", "treasure"]
```

## Sık yapılan hatalar

- Sonuçta hiçbir seçimin götürmediği pasajların da bulunmasını beklemek: yalnız ulaşılabilenler sayılır.
- Sonucu pasaj sayısı sanmak: yalnız sonları içerir.
- Kendi arayüzünüzün her çiziminde çağırmak: tüm hikâyeyi dolaşır; bir kez hesaplayın.
