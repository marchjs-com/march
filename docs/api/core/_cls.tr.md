`_cls(el, value)` bir derleyici çıktı hedefidir: derlenmiş bir şablondaki tek bir öğenin `class`'ını bağlar. Derleyici bunu,
yerel bir öğedeki `class={…}` (ya da `className`) için, class şablonun ortak etkisine katılmadığında üretir (daha ucuz
biçimler `_scl` ve `_scls`'tir). `h()` de kullanır. Uygulama kodunda JSX'te `class` yazarsınız, `_cls`'yi çağırmazsınız.

## Ne zaman kullanılır

Elle değil. JSX'te `class={…}` ya da `class:name={cond}` kullanın. Değer, March'ta her yerde olduğu gibi metin, dizi ya da
nesne olabilir.

## Nasıl çalışır

`_cls` değeri `bindValue`'ya verir: fonksiyon olan değer (sinyal, computed, derleyici thunk'ı) değiştikçe class'ı yeniden
yazan kendi `effect`'ini alır; başka değer bir kez uygulanır. Class'ı `setClass` kurar:

- metin olduğu gibi yazılır;
- dizi, doğru (truthy) her öğesini katar (`["a", cond && "b"]`);
- nesne, değeri doğru olan her anahtarı katar (`{ active: $on, big: false }`);
- `null` / `undefined` boş class yazar;
- `sx` (March'ın stil prop'u) sınıfları sona eklenir; yani `class` ve `sx` aynı öğede bir arada olabilir.

`setClass`, `setAttribute("class", …)` ile yazar ve düz bir metin değişmediyse yazmayı atlar.

## Parametreler

- `el` — öğe.
- `value` — bir class değeri ya da onu döndüren fonksiyon.

## Örnek

```tsx
export function Row(props: { name: string }) {
  let $selected = false;
  // class={…} compiles to _cls (or the shared form); the object form toggles classes by key
  return (
    <li class={{ row: true, "is-selected": $selected }} on:click={() => ($selected = !$selected)}>
      {props.name}
    </li>
  );
}
```

## Sık yapılan hatalar

- Class metnini elle kurup aynı öğede bir de `class:name` kullanmak: `class:name` tek bir sınıfı `classList` ile açıp
  kapatır, sonradan yapılan tüm-class yazımı onu ezebilir. Öğe başına tek biçim seçin.
- `class`'a stil metni koymak: `sx`, bir sınıf ya da `style` nesnesi kullanın (metin biçimli stil desteklenmez).
