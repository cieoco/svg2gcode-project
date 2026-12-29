import { buildMach3Probe } from './cam/mach3-probe.js';

const panel = document.createElement('section');
panel.className = 'settings-section pane';
panel.innerHTML = `
    <h2 class="subpanel-title">Mach3 Z 軸對刀｜機台驗證版</h2>
    <p>獨立下載對刀巨集，在 Mach3 執行；不會加入加工刀路。僅設定 G54 的 Z，XY 仍須自行對刀。</p>
    <p>使用毫米原生單位，關閉刀長補償。對刀前請停主軸，測試 Probe 訊號，將刀移到板子上方。</p>
    ${[
        ['plate', '對刀板實測厚度 (mm)', ''],
        ['surface', '板子放置面相對加工 Z0 的高度 (mm)', ''],
        ['travel', '最大向下探測距離 (mm)', '5'],
        ['feed', '探測速度 (mm/min)', '30'],
        ['retract', '接觸後向上退刀量 (mm)', '3']
    ].map(([id, label, value]) => `<div class="kv-row"><label class="kv-label" for="probe-${id}">${label}</label><input class="kv-field" id="probe-${id}" type="number" min="0" step="0.01" value="${value}"></div>`).join('')}
    <p>頂面為 Z0、板放頂面：填 0。底面為 Z0、板放頂面：填實測材料厚度。板直接放在 Z0 基準面：填 0。清掃後請重新量測，並核對加工原點。</p>
    <p>第一版採單次低速探測。未接觸、資料異常或外掛不相容會拒絕更新零點；不自動重試。退刀後取走板子及夾線。</p>
    <button class="btn btn-secondary" id="download-probe" type="button">下載 Mach3 對刀巨集 (.m1s)</button>
    <p role="status" id="probe-status"></p>
    <details><summary>安裝與機台驗證</summary><p>先備份 Mach3 原有 Auto Tool Zero 按鈕腳本。開啟 Operator → Edit Button Script，點 Auto Tool Zero，將下載檔案的文字貼入並儲存。巨集不會自行安裝。</p><p>先在 Diagnostics 確認接觸／放開會切換 Probe 指示。首次讓刀具遠離工件，以手動接觸板子測試停止，確認急停可用；這次測試的零點不可用於加工。再於實際板面低速對刀，檢查抬刀後 Z 讀值、重複量測與實際間隙。</p><p>需確認控制卡支援 G31 及 #2002。自動退離接點的外掛會被本版保守檢查拒絕；不要直接刪除檢查。執行後保持 G54、G90、G94，主軸與冷卻關閉；不恢復先前刀長補償。</p></details>`;
document.querySelector('.action-bar').before(panel);
const post = document.getElementById('postProcessor');
const refresh = () => { panel.hidden = post.value !== 'mach3'; };
post.addEventListener('change', refresh);
document.addEventListener('DOMContentLoaded', refresh);
refresh();
document.getElementById('download-probe').addEventListener('click', () => {
    const status = document.getElementById('probe-status');
    try {
        const values = Object.fromEntries(['plate', 'surface', 'travel', 'feed', 'retract'].map(key => {
            const raw = document.getElementById(`probe-${key}`).value.trim();
            return [key, raw === '' ? NaN : Number(raw)];
        }));
        const script = buildMach3Probe(values);
        const url = URL.createObjectURL(new Blob([script], { type: 'text/plain;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Mach3-Z-Touch-Off.m1s';
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        status.textContent = '巨集已下載。請依下方安裝與驗證步驟在機台測試；尚未驗證控制卡相容性。';
    } catch (error) {
        status.textContent = error.message;
    }
});
