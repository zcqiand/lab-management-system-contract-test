# 建築エンジニアリング実験室管理システム契約整合性検証リポジトリ

[English](README.md) | [简体中文](README.zh-CN.md) | [繁體中文](README.zh-TW.md) | 日本語

建築エンジニアリング実験室管理システム契約整合性検証リポジトリ（`lab-management-system-contract-test`）——システムの位置づけを一文で（未定）。

本リポジトリは『（書籍情報未定）』のケース（未定）向けの実行可能な付属プロジェクトであり、書籍コードブロックの **source of truth** です。

## クイックスタート

```bash
# 前提：node + npm（依存はすべて npmmirror 経由）
npm install --registry=https://registry.npmmirror.com                    # 依存インストール
node scripts/check_ssot_coverage.mjs    # L2 SSOT カバレッジチェック
npx --no tsc --noEmit                   # L3 型チェック
npx --no vitest run                     # L4 契約テスト
```

## 機能

コア機能を特性ごとに箇条書きで記述します（`docs/functions/function-tree.md` 参照）。

## 技術スタック

| 技術 | バージョン |
| :--- | :--- |
| vitest / TypeScript | バージョンは package.json 参照（ピン留め） |

> 依存バージョンは `version-lock.json` の `version_lock` と一致しており、lock 外のライブラリは導入しません。

## 関連書籍と章マッピング

| 章 | テーマ | 対応ソースファイル |
| :--- | :--- | :--- |
| （未定） | | |

### 書籍1『ASP.NET Core 基礎から実プロジェクトまで』

- 書籍位置づけ：xr-know-016。第 36 章の本文コードブロックが本リポジトリの `source=` アンカーに紐づきます
- 対応バージョン：`v0.3.5-20260923`（registry 凍結タグ。コードはこれを正とします）

| 章 | 章題 | 対応ソースファイル |
| :--- | :--- | :--- |
| 36 | フロント・バック連携：REST 契約とフロントエンド接続 | — |
## クイックリンク

- [CLAUDE.md](CLAUDE.md) —— 開発規約とコーディング規範
- システムアーキテクチャ（docs/ARCHITECTURE.md は未作成）—— 構造 / 境界 / データフロー / 意思決定
- [機能仕様](docs/functions/function-tree.md) —— 機能名・説明・受入基準
- 今後の開発計画（PLAN.md は未作成）—— TODO とイテレーションの方向性
- 更新履歴（CHANGELOG.md は未作成）—— バージョン変更記録
