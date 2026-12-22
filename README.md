# 超市商品目录

- 开市客：https://benzhipeng.github.io/supermarket-catalog/costco/
- 奥乐齐：https://benzhipeng.github.io/supermarket-catalog/aldi/
- 小象超市：https://benzhipeng.github.io/supermarket-catalog/xiaoxiang/
- 永辉线上超市：https://benzhipeng.github.io/supermarket-catalog/yonghui/
- 食品比价（开市客 / 奥乐齐 / 小象 / 永辉）：https://benzhipeng.github.io/supermarket-catalog/compare/

## 定时更新（GitHub Actions）

> 工作流文件在 `workflows-template/`，需要将 `workflows-template/*.yml` 复制到 `.github/workflows/` 并推送到仓库（需要带 `workflow` 权限的 GitHub token）。


- 开市客：每天 04:00（北京时间）自动抓取 7 家门店数据并更新
- 奥乐齐：每周日 03:00（北京时间）自动刷新 146 家门店价格库存

也可以手动触发：仓库 Actions 页面 → 选择 workflow → Run workflow。

## 本地更新

```bash
python3 scripts/update_costco.py
python3 scripts/update_aldi.py
```
