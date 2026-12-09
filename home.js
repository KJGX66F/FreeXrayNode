// 首页：救助流浪猫公益页面（伪装页，与节点功能无关，零外部资源）
const HOME_PAGE = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>暖爪小站 · 救助流浪猫</title>
<meta name="description" content="领养代替购买，绝育代替捕杀。给流浪猫一个温暖的家。">
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: "PingFang SC", "Microsoft YaHei", sans-serif; color: #3d2c1e; background: #fff8f0; line-height: 1.8; }
  header { background: linear-gradient(135deg, #ffb26b, #ff8c69); color: #fff; text-align: center; padding: 64px 20px 52px; }
  header .paw { font-size: 52px; line-height: 1; }
  header h1 { font-size: 36px; margin: 14px 0 8px; letter-spacing: 2px; }
  header p { font-size: 17px; opacity: .95; }
  main { max-width: 860px; margin: 0 auto; padding: 36px 20px 10px; }
  section { background: #fff; border-radius: 16px; padding: 28px 30px; margin-bottom: 22px; box-shadow: 0 2px 12px rgba(180,120,60,.10); }
  h2 { font-size: 22px; color: #e06a2c; margin-bottom: 12px; }
  ul { padding-left: 22px; }
  li { margin-bottom: 6px; }
  .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; }
  .card { background: #fff3e6; border-radius: 12px; padding: 20px; text-align: center; }
  .card .icon { font-size: 34px; }
  .card h3 { margin: 8px 0 6px; font-size: 17px; }
  .card p { font-size: 14px; color: #7a5c44; }
  footer { text-align: center; color: #a98a72; font-size: 14px; padding: 26px 20px 40px; }
</style>
</head>
<body>
<header>
  <div class="paw">🐾</div>
  <h1>暖爪小站</h1>
  <p>领养代替购买 · 绝育代替捕杀 · 给流浪猫一个温暖的家</p>
</header>
<main>
  <section>
    <h2>为什么救助流浪猫？</h2>
    <p>城市里每一只流浪猫，平均寿命只有两三年：饥饿、严寒、疾病和车祸，是它们每天要面对的危险。它们大多曾经是家猫，被遗弃后才流落街头。一顿饱饭、一次绝育、一个愿意收留它的人，就能彻底改变它的一生。</p>
  </section>
  <section>
    <h2>你能做的三件事</h2>
    <div class="cards">
      <div class="card"><div class="icon">🏠</div><h3>领养代替购买</h3><p>想养猫时，先去看看待领养的流浪猫。它们同样亲人、同样可爱，只是缺一个机会。</p></div>
      <div class="card"><div class="icon">✂️</div><h3>支持 TNR 绝育</h3><p>捕捉、绝育、放归，是控制流浪猫数量最人道有效的方法，一只母猫绝育能避免几十只小猫流浪。</p></div>
      <div class="card"><div class="icon">🍚</div><h3>科学投喂</h3><p>喂猫粮和清水，不要喂牛奶、巧克力、洋葱和带刺的鱼骨。投喂后清理现场，做文明喂猫人。</p></div>
    </div>
  </section>
  <section>
    <h2>遇到受伤的流浪猫怎么办？</h2>
    <ul>
      <li>先保证自身安全，受伤的猫可能因疼痛抓咬，尽量用毛巾或纸箱辅助转移。</li>
      <li>联系附近的宠物医院或当地动物救助组织，说明位置和猫的状态。</li>
      <li>拍照记录并在社区群、救助平台发布求助信息，注明具体地点和联系方式。</li>
      <li>不要随意投喂人用药物，剂量不当可能致命。</li>
    </ul>
  </section>
  <section>
    <h2>领养前请想清楚</h2>
    <ul>
      <li>猫的寿命有十几年，领养是长期的承诺，不是心血来潮。</li>
      <li>封窗、疫苗、绝育、猫粮猫砂，都是养猫的基本开销。</li>
      <li>家人同意、住所允许，再把猫带回家；不弃养，是对它最基本的负责。</li>
    </ul>
  </section>
</main>
<footer>暖爪小站 · 愿每一只流浪猫，都能遇见心软的神 🐱</footer>
</body>
</html>`;

module.exports = { HOME_PAGE };
