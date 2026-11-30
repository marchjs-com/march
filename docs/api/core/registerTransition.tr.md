`registerTransition(name, fn)`, `transition:` yönergesine adlandırılmış bir animasyon ekler. `"pop"` kaydettikten sonra
herhangi bir öğe `<div transition:pop>` yazabilir; March, o öğe sayfaya eklenirken ("in") ve kaldırılırken ("out")
fonksiyonunu çalıştırır. `march/motion`'ın `blur` ve `fly`'ı ve `fade`, `slide`, `scale`'in daha akıcı sürümlerini eklemek
için kullandığı genişleme noktasıdır.

## Ne zaman kullanılır

- Kendi giriş / çıkış animasyonuna ihtiyacın var ve her yerde aynı `transition:name` sözdizimiyle kullanmak istiyorsun.
- Geçiş taşıyan bir kitaplık ya da eklenti yazıyorsun (`march/motion` bunu yapar).
- Tek bir öğeyi bir kez canlandırmak için animasyon API'sini doğrudan çağır; keyframe'lerden geçiş tanımlamak için
  `march/motion`'daki `defineTransition`'ı kullan; o senin yerine `registerTransition`'ı çağırır.
- Üç yerleşik geçiş (`fade`, `slide`, `scale`) bir şey kaydetmeden çalışır (düz CSS sınıfları).

## Nasıl çalışır

Bir öğeye `transition:name={options}` yazmak March'ın adı aramasını sağlar:

1. `registerTransition` ile kaydedilmiş geçiş kazanır. Yaratılırken March, bir microtask içinde (öğe DOM'a girdikten sonra)
   `fn(el, options, "in")`'i çalıştırır. Bir de **çıkış kancası** saklar: öğe `<If>`, `<For>`, `<Switch>` ya da herhangi bir
   bölge tarafından kaldırılınca March `fn(el, options, "out")`'u çağırır ve dönen söz bitene kadar öğeyi sayfada tutar,
   sonra kaldırır. Çıkış animasyonundaki hatalar yutulur; öğe yine de kaldırılır.
2. Aksi hâlde yerleşik CSS geçişleri `fade`, `slide`, `scale` kullanılır (`m-t-*-in` / `-out` sınıfları; çıkış
   `animationend`'i ya da `options.duration` ms'yi, varsayılan 400, bekler).
3. Bilinmeyen ad `March: unknown transition "name"` hatası fırlatır.

Aynı adı yeniden kaydetmek öncekinin yerine geçer. Kayıt sayfaya geneldir.

## Parametreler

- `name` (`string`): JSX'te `transition:`'dan sonraki sözcük.
- `fn` (`(el: Element, opts: unknown, dir: "in" | "out") => Promise<void> | void`): `el` öğedir, `opts` JSX'te verilen değerdir
  (`transition:pop={{ duration: 300 }}`; değersiz yazılırsa `true`), `dir` öğenin girdiğini mi çıktığını mı söyler.
  `"out"` için animasyon bitince çözülen bir söz döndür.

## Dönüş değeri

Yok (`void`).

## Örnek

```tsx
import { registerTransition, If } from "march";

// a "pop" transition with the Web Animations API
registerTransition("pop", (el, opts, dir) => {
  const o = (opts && typeof opts === "object" ? opts : {}) as { duration?: number };
  const frames = [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)" }];
  const anim = el.animate(dir === "in" ? frames : [...frames].reverse(), { duration: o.duration ?? 200, fill: "both" });
  return anim.finished.then(() => undefined);   // for "out", March waits for this
});

function Notice(props: { show: boolean }) {
  return <If when={props.show}>
    <p transition:pop={{ duration: 250 }}>Saved</p>
  </If>;
}
```

## Sık yapılan hatalar

- `"out"` çağrısından bir şey döndürmemek: öğe hemen kaldırılır ve animasyon kesilir. Sözü döndür.
- İlk öğe yaratıldıktan sonra kaydetmek: o öğe zaten "unknown transition" hatası verdi.
- Hareket tercihine saygı burada senin işin: `prefers-reduced-motion`'a bak (`march/motion` geçişleri bunu yapar).
- Yerleşim özelliklerini canlandırmak: `transform` ve `opacity` kullan.
