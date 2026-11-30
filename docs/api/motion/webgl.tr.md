`webgl(gl, program, options)` bir WebGL shader programını animasyon hedefine çevirir. Sahneyi, alanları shader'ın
uniform'ları olan (zaman değeri, renk, konum) bir `state` nesnesi olarak tanımlarsın; sonra bu alanları diğer her özellik
gibi `animate()` ya da `timeline()` ile canlandırırsın. Motor her karede yeni uniform değerlerini yazar ve çizim işlevini
çağırır; böylece shader arka planı, parlayan bir küre ya da geçiş efekti çevresindeki DOM animasyonlarıyla aynı saatte,
aynı duraklatma, hız ve azaltılmış hareket kurallarıyla ilerler.

## Ne zaman kullanılır

- Kendi `requestAnimationFrame` döngün yerine animasyon motoru tarafından sürülmesi gereken bir shader: `webgl`.
- 2B canvas çizimi: aynı fikir, 2B bağlamla `canvas2d(canvas, draw, state)`.
- Düz DOM öğeleri ya da CSS değişkenleri: `animate(element, ...)`. Hedef sarmalayıcıya gerek yoktur.
- Tam bir 3B motor (modeller, ışıklar, kameralar): o motorun kendi döngüsünü kullan; `webgl`, kendi yazdığın bir programın
  birkaç uniform'u içindir.

## Nasıl çalışır

WebGL bağlamını, programın derlenmesini ve geometriyi sen kurarsın; `webgl()` yalnızca programı animasyon motoruna bağlar.
Hedef bir nesne döndürür (`state`, `gl`, `program`, `draw()`). Bu hedefi `animate()` işlevinin ilk bağımsız değişkeni
olarak verirsin:

```
const sky = webgl(gl, program, { state: { uTime: 0 }, draw: (gl) => gl.drawArrays(gl.TRIANGLES, 0, 6) });
animate(sky, { uTime: [0, 10] }, { duration: 10000, iterations: Infinity });
```

Animasyonun her karesinde, tüm alanlar yazıldıktan sonra motor `flush` çağırır: `gl.useProgram(program)` yapar, `state`'in
her alanını uniform olarak yükler ve `draw(gl, state)` işlevini çağırır. Canvas ekran dışındaysa çizilmez. Alan değerleri
uniform türlerine şöyle eşlenir:

- sayı `uniform1f`'e (`float`) gider;
- 2, 3 ya da 4 sayılık dizi `uniform2fv`, `uniform3fv`, `uniform4fv`'ye; diğer uzunluklar `uniform1fv`'ye gider;
- renk (`"#36f"` gibi CSS renk metni ya da canlandırılan renk) sRGB 0..1 ve alfa olan bir `vec4`'e gider. İki keyframe
  arasındaki renkler OKLab uzayında karıştırılır; karışım dengeli görünür.

Programda o adda uniform yoksa alan sessizce atlanır (konum bir kez aranır ve hatırlanır). Hedefin `draw()` işlevi hemen
yükler ve çizer: ilk kare ya da yeniden boyutlandırma sonrası için kullan.

## Parametreler

- `gl` - bir `WebGLRenderingContext` ya da `WebGL2RenderingContext`.
- `program` - o bağlam için oluşturduğun, bağlanmış bir `WebGLProgram`.
- `options.state` - başlangıç durum nesnesi. Alanları hem canlandırılabilir özellikler hem uniform değerleridir; canlandırdığın her
  alana doğru türde bir başlangıç değeri ver.
- `options.draw` - `(gl, state) => void`: çizim çağrısını yap (tamponları bağla, `drawArrays` ya da `drawElements`). Program
  zaten kullanımda ve uniform'lar ayarlanmıştır.
- `options.uniforms` - isteğe bağlı: durum alanından farklı bir uniform adına eşleme, örneğin `{ time: "u_time" }`.

## Dönüş değeri

`animate()` ya da `timeline().add()` işlevine verilecek hedef (`{ state, gl, program, draw() }`). Güncel değerleri
`target.state` içinden oku.

## Örnek

```tsx
import { animate, webgl } from "march/motion";

function Glow() {
  // use:start runs once with the canvas element, after it exists.
  const start = (canvas: HTMLCanvasElement) => {
    const gl = canvas.getContext("webgl")!;
    const program = compile(gl, vertexSource, fragmentSource); // your own helper: shaders + link
    // A full-screen quad (6 vertices) is bound by the helper; here we only draw it.
    const target = webgl(gl, program, {
      state: { uTime: 0, uTint: "#3366ff" },
      draw: (g) => g.drawArrays(g.TRIANGLES, 0, 6),
    });
    animate(target, { uTime: [0, 6.28], uTint: ["#3366ff", "#ff3399"] }, {
      duration: 4000, iterations: Infinity, direction: "alternate", easing: "linear",
    });
  };
  return <canvas width="640" height="360" use:start />;
}
```

## Sık yapılan hatalar

- Durum alanını uniform'undan farklı adlandırmak (`time` ile `u_time`): alan sessizce atlanır. Adı değiştir ya da
  `options.uniforms` ile eşle.
- Sayı, sayı dizisi ve renk dışında bir metin (örneğin `"1px"`) canlandırmak: yalnızca sayılar, sayı dizileri ve renkler
  yüklenir.
- Kare başına GL ayarlarını (viewport, tamponlar, karışım) başka yerde yapmak: uniform'lar ayarlandıktan sonra her karede
  çalışan `draw` içine koy.
- Canvas gizliyken 60 fps beklemek: canvas ekran dışındayken sahne çizilmez.
