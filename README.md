# Lab 2: 使用 AWS CDK 建立 CloudFront + S3 靜態網站

## 📋 Lab 概述

在本實驗中，您將學習如何使用 AWS Cloud Development Kit (CDK) 以程式碼方式建立一個全球分發的靜態網站。您將建立：

- 🪣 私有 S3 bucket 儲存網站內容
- ☁️ CloudFront CDN Distribution 全球分發
- 🔒 Origin Access Control (OAC) 安全存取機制
- 📝 自動配置的 bucket policy

**預估時間：** 45 分鐘

---

## 🎯 學習目標

完成本 lab 後，您將能夠：

1. 理解 AWS CDK 的基本結構和概念
2. 使用 TypeScript 定義 AWS 基礎架構
3. 部署 CloudFront distribution 搭配 S3 origin
4. 理解 Origin Access Control (OAC) 的運作方式
5. 驗證全球 CDN 的部署和快取行為

---

## 📚 前置需求

### 必要安裝：

1. **Docker Desktop**
   - macOS: https://docs.docker.com/desktop/install/mac-install/
   - Windows: https://docs.docker.com/desktop/install/windows-install/
2. **Visual Studio Code**
   - 下載：https://code.visualstudio.com/
3. **VS Code Remote - Containers 擴充功能**
   - 在 VS Code 中搜尋 "Remote Development Extension" 並安裝

### AWS 憑證：

- IAM User Access Key ID
- IAM User Secret Access Key
- 您的 IAM user 需要有 `AdministratorAccess` 權限

---

## 🚀 Lab 步驟

### 第 1 部分：環境設定 (10 分鐘)

#### 步驟 1.1：啟動 Dev Container

1. 在 VS Code 中開啟 `labs/lab2-cloudfront-s3/` 資料夾
   ```bash
   File → Open Folder → 選擇 lab2-cloudfront-s3 資料夾
   ```

2. VS Code 會偵測到 `.devcontainer` 設定並顯示提示
   - 點擊 **"Reopen in Container"**
   - 或按 `F1`，輸入 "Reopen in Container"

3. 等待容器建置完成（第一次需要 2-3 分鐘）
   - Docker 會下載 Node.js 18 映像檔
   - 自動安裝 AWS CDK CLI
   - 自動執行 `npm install` 安裝相依套件

4. 容器啟動後，您會看到終端機提示符號變成 `node@...`

#### 步驟 1.2：設定 AWS 憑證

在 VS Code 終端機中執行：

```bash
aws configure
```

輸入您的 AWS 憑證：
```
AWS Access Key ID [None]: YOUR_ACCESS_KEY_ID
AWS Secret Access Key [None]: YOUR_SECRET_ACCESS_KEY
Default region name [None]: us-west-2
Default output format [None]: json
```

驗證設定：
```bash
aws sts get-caller-identity
```

您應該會看到您的 AWS 帳號資訊。

#### 步驟 1.3：Bootstrap CDK（首次使用）

CDK 需要在 AWS 帳號中建立一些基礎資源（S3 bucket、IAM roles）來管理部署。

```bash
cdk bootstrap aws://ACCOUNT-ID/us-west-2
```

將 `ACCOUNT-ID` 替換為您的 AWS 帳號 ID（從上一步的輸出中取得）。

**注意：** 每個帳號每個 region 只需要 bootstrap 一次。如果已經執行過，會顯示 "CDK bootstrap stack already exists"。

---

### 第 2 部分：理解 CDK 程式碼 (10 分鐘)

#### 步驟 2.1：探索專案結構

```
lab2-cloudfront-s3/
├── bin/
│   └── lab2-cloudfront-s3.ts      # CDK app 進入點
├── lib/
│   └── cloudfront-s3-stack.ts     # 主要 Stack 定義
├── test/
│   └── sample-website/            # 網站內容
│       ├── index.html
│       └── error.html
├── package.json                    # Node.js 相依套件
├── cdk.json                        # CDK 設定
└── tsconfig.json                   # TypeScript 設定
```

#### 步驟 2.2：檢視 Stack 定義

開啟 `lib/cloudfront-s3-stack.ts`，這個檔案定義了所有 AWS 資源：

**關鍵概念：**

1. **S3 Bucket（第 17-28 行）**
   
   ```typescript
   const websiteBucket = new s3.Bucket(this, 'WebsiteBucket', {
     blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
     // ...
   });
   ```
   - Bucket 保持私有（`BLOCK_ALL`）
   - CloudFront 透過 OAC 存取
   
2. **Origin Access Control（第 32-35 行）**
   ```typescript
   const oac = new cloudfront.S3OriginAccessControl(this, 'OAC', {
     signing: cloudfront.Signing.SIGV4_NO_OVERRIDE,
   });
   ```
   - 新的安全標準（取代 OAI）
   - 使用 AWS Signature Version 4 簽名

3. **CloudFront Distribution（第 39-67 行）**
   
   ```typescript
   const distribution = new cloudfront.Distribution(this, 'Distribution', {
     defaultBehavior: {
       origin: origins.S3BucketOrigin.withOriginAccessControl(websiteBucket, {
         originAccessControl: oac,
       }),
       // ...
     },
     // ...
   });
   ```
   - 設定 S3 作為 origin
   - 啟用 HTTPS
   - 自訂 404 錯誤頁面
   
4. **內容部署（第 71-80 行）**
   ```typescript
   new s3deploy.BucketDeployment(this, 'DeployWebsite', {
     sources: [s3deploy.Source.asset(path.join(__dirname, '..', 'test', 'sample-website'))],
     destinationBucket: websiteBucket,
     distribution: distribution,
     distributionPaths: ['/*'],
   });
   ```
   - 自動上傳網站檔案
   - 自動清除 CloudFront 快取

#### 步驟 2.3：檢視 CDK App 進入點

開啟 `bin/lab2-cloudfront-s3.ts`：

```typescript
const app = new cdk.App();

new CloudFrontS3Stack(app, 'CloudFrontS3Stack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: 'us-west-2',
  },
  // ...
});
```

這是 CDK app 的進入點，實例化我們的 Stack。

---

### 第 3 部分：編譯與合成 CDK App (5 分鐘)

#### 步驟 3.1：編譯 TypeScript

```bash
npm run build
```

這會將 TypeScript 編譯成 JavaScript。

#### 步驟 3.2：合成 CloudFormation Template

```bash
cdk synth
```

這個指令會：
- 執行 CDK app
- 生成 CloudFormation template
- 顯示完整的 YAML 輸出

**觀察輸出：**
- 找到 `AWS::S3::Bucket` 資源
- 找到 `AWS::CloudFront::Distribution` 資源
- 找到自動生成的 bucket policy

**重點：** 您的 50-70 行 TypeScript 程式碼生成了數百行的 CloudFormation！這就是 CDK 的威力。

---

### 第 4 部分：部署基礎架構 (15 分鐘)

#### 步驟 4.1：預覽將要建立的資源

```bash
cdk diff
```

這會顯示將要建立的資源清單。

#### 步驟 4.2：部署到 AWS

```bash
cdk deploy
```

**部署過程：**
1. CDK 將 template 上傳到 S3
2. CloudFormation 開始建立資源
3. 您會看到進度更新

**重要：** 在提示 "Do you wish to deploy these changes (y/n)?" 時，輸入 `y`

**預期時間：**
- S3 bucket 建立：~10 秒
- CloudFront distribution 建立：~5-10 分鐘
- 內容部署：~30 秒

#### 步驟 4.3：等待 CloudFront 部署完成

CloudFront distribution 需要部署到全球的 edge locations，這需要 15-20 分鐘。

**同時，您可以：**

1. 前往 AWS Console → CloudFormation
2. 找到 `CloudFrontS3Stack`
3. 點擊 "Resources" 標籤查看建立的資源
4. 點擊 "Outputs" 標籤查看輸出值

#### 步驟 4.4：記錄輸出值

部署完成後，終端機會顯示輸出：

```
Outputs:
CloudFrontS3Stack.BucketName = cloudfront-s3-stack-websitebucket-xxxxx
CloudFrontS3Stack.DistributionDomainName = d1234567890abc.cloudfront.net
CloudFrontS3Stack.WebsiteURL = https://d1234567890abc.cloudfront.net
```

**複製 WebsiteURL 並儲存起來！**

---

### 第 5 部分：測試與驗證 (5 分鐘)

#### 步驟 5.1：檢查 CloudFront 部署狀態

1. 前往 AWS Console → CloudFront
2. 找到您的 distribution
3. 檢查 "Status" 欄位：
   - `Deploying`：還在部署中，請等待
   - `Enabled`：部署完成，可以存取

#### 步驟 5.2：存取網站

在瀏覽器中開啟 WebsiteURL（從步驟 4.4）：

```
https://d1234567890abc.cloudfront.net
```

**您應該看到：**
- 紫色漸層背景的歡迎頁面
- "✓ 部署成功" 徽章
- 列出架構組件的資訊框

#### 步驟 5.3：測試錯誤頁面

在 URL 後面加上不存在的路徑：

```
https://d1234567890abc.cloudfront.net/nonexistent
```

**您應該看到：**
- 粉紅色漸層背景的 404 錯誤頁面
- "404 找不到頁面" 訊息

#### 步驟 5.4：驗證 S3 Bucket 是私有的

1. 前往 AWS Console → S3
2. 找到您的 bucket（名稱在 Outputs 中）
3. 點擊進入，找到 `index.html`
4. 點擊 "Object URL"

**預期結果：** 您應該看到 "Access Denied" 錯誤

**原因：** Bucket 是私有的，只有 CloudFront 可以透過 OAC 存取！

#### 步驟 5.5：檢查 CloudFront 快取

在瀏覽器中開啟開發者工具（F12），重新整理頁面：

1. 切換到 "Network" 標籤
2. 找到 `index.html` 請求
3. 檢查 Response Headers：
   - `X-Cache: Hit from cloudfront` = 內容從快取提供
   - `X-Cache: Miss from cloudfront` = 內容從 origin 提取

---

## 🎓 進階挑戰（選做）

### 挑戰 1：修改網站內容

1. 編輯 `test/sample-website/index.html`
2. 修改標題或加入您的名字
3. 重新部署：
   ```bash
   cdk deploy
   ```
4. 等待 cache invalidation 完成
5. 重新整理瀏覽器驗證變更

### 挑戰 2：查看 CloudFormation Template

```bash
cdk synth > template.yaml
code template.yaml
```

觀察 CDK 為您生成的完整 CloudFormation template。

### 挑戰 3：查看建立的 IAM Roles 和 Policies

1. 前往 AWS Console → IAM → Roles
2. 搜尋 "CloudFrontS3Stack"
3. 檢查 CDK 自動建立的角色和權限

---

## 🧹 清理資源

**重要：** 為避免產生費用，完成 lab 後請刪除所有資源。

```bash
cdk destroy
```

輸入 `y` 確認刪除。

**這會刪除：**
- CloudFront distribution
- S3 bucket 及其內容
- IAM roles 和 policies
- CloudFormation stack

**注意：** CloudFront distribution 的刪除可能需要 15-20 分鐘。

---

## 📊 架構圖

```
┌─────────┐       HTTPS        ┌──────────────────┐
│ 使用者   │ ───────────────► │   CloudFront     │
│         │                    │   Distribution   │
└─────────┘                    │  (Global Edge)   │
                               └─────────┬────────┘
                                         │
                                  OAC (Signature V4)
                                         │
                                         ▼
                               ┌──────────────────┐
                               │   S3 Bucket      │
                               │   (Private)      │
                               │                  │
                               │  - index.html    │
                               │  - error.html    │
                               └──────────────────┘
```

---

## ❓ 常見問題

### Q1: "Unable to locate credentials" 錯誤

**解決方案：** 執行 `aws configure` 設定您的 AWS 憑證。

### Q2: CloudFront distribution 一直顯示 "Deploying"

**解決方案：** 這是正常的。CloudFront 全球部署需要 15-20 分鐘，請耐心等待。

### Q3: 網站顯示 403 Forbidden

**可能原因：**
1. Distribution 還在部署中 → 等待完成
2. Bucket policy 未正確設定 → `cdk deploy` 應該會自動設定
3. 檔案不存在 → 檢查 `test/sample-website/` 目錄

### Q4: "CDK bootstrap required" 錯誤

**解決方案：** 執行 `cdk bootstrap aws://ACCOUNT-ID/us-west-2`

### Q5: 修改內容後沒有生效

**原因：** CloudFront 快取
**解決方案：**
1. 等待 cache invalidation 完成（cdk deploy 會自動執行）
2. 或手動清除快取：CloudFront Console → Invalidations → Create Invalidation → Path: `/*`

---

## 📚 延伸學習

### CDK 相關資源：
- AWS CDK 文件：https://docs.aws.amazon.com/cdk/
- CDK API 參考：https://docs.aws.amazon.com/cdk/api/v2/
- CDK Workshop：https://cdkworkshop.com/

### CloudFront 相關資源：
- CloudFront 文件：https://docs.aws.amazon.com/cloudfront/
- 快取最佳實踐：https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/ConfiguringCaching.html

### 相關 AWS 服務：
- Route 53：為 CloudFront distribution 設定自訂網域
- AWS Certificate Manager (ACM)：為自訂網域啟用 HTTPS
- Lambda@Edge：在 edge locations 執行程式碼

---

## ✅ Lab 完成檢查清單

- [ ] 成功啟動 Dev Container
- [ ] 設定 AWS 憑證
- [ ] Bootstrap CDK
- [ ] 理解 CloudFront-S3 Stack 程式碼
- [ ] 成功執行 `cdk synth`
- [ ] 成功部署 Stack (`cdk deploy`)
- [ ] 在瀏覽器中存取 CloudFront URL
- [ ] 驗證錯誤頁面（404）
- [ ] 確認 S3 bucket 是私有的
- [ ] 清理資源 (`cdk destroy`)

---

**恭喜！** 🎉

您已經完成 Lab 2，學會了如何使用 AWS CDK 以程式碼方式建立全球分發的靜態網站。您現在理解了：

- 📦 如何使用 CDK 定義基礎架構
- ☁️ CloudFront 與 S3 的整合方式
- 🔒 Origin Access Control (OAC) 的安全機制
- 🌍 全球 CDN 的快取行為

這些技能是現代雲端架構師和 DevOps 工程師的核心能力！

---

**需要幫助？** 請舉手示意講師。
