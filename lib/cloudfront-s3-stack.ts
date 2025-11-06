import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as s3deploy from 'aws-cdk-lib/aws-s3-deployment';
import * as path from 'path';

export class CloudFrontS3Stack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // 步驟 1: 建立 S3 bucket 儲存靜態網站內容
    // 注意：bucket 保持私有，不允許公開存取
    const websiteBucket = new s3.Bucket(this, 'WebsiteBucket', {
      // 自動生成唯一的 bucket 名稱
      bucketName: undefined,

      // 移除策略：當 stack 被刪除時，bucket 也會被刪除（僅適用於測試環境）
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,

      // 保持 bucket 私有 - CloudFront 將透過 OAC 存取
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,

      // 啟用加密（生產環境最佳實踐）
      encryption: s3.BucketEncryption.S3_MANAGED,
    });

    // 步驟 2: 建立 Origin Access Control (OAC)
    // OAC 是新的標準方式，取代了舊的 OAI (Origin Access Identity)
    // 它允許 CloudFront 安全地存取私有 S3 bucket
    const oac = new cloudfront.S3OriginAccessControl(this, 'OAC', {
      signing: cloudfront.Signing.SIGV4_NO_OVERRIDE,
    });

    // 步驟 3: 建立 CloudFront Distribution
    // Distribution 將您的內容分發到全球的 edge locations
    const distribution = new cloudfront.Distribution(this, 'Distribution', {
      // 設定 S3 bucket 作為 origin
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(websiteBucket, {
          originAccessControl: oac,
        }),

        // 快取策略：使用 AWS 管理的快取最佳化策略
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,

        // 只允許 HTTPS 連線（安全最佳實踐）
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      },

      // 預設根物件（當訪問 "/" 時顯示的檔案）
      defaultRootObject: 'index.html',

      // 自訂錯誤回應：當發生 404 錯誤時顯示 error.html
      errorResponses: [
        {
          httpStatus: 404,
          responseHttpStatus: 404,
          responsePagePath: '/error.html',
          ttl: cdk.Duration.minutes(5),
        },
      ],

      // 價格等級：使用所有 edge locations（生產環境）
      // 在測試環境可以使用 PRICE_CLASS_100 降低成本
      priceClass: cloudfront.PriceClass.PRICE_CLASS_ALL,

      // 啟用 IPv6（現代網路最佳實踐）
      enableIpv6: true,
    });

    // 步驟 4: 部署網站內容到 S3 bucket
    // 這會自動上傳 test/sample-website/ 目錄下的所有檔案
    new s3deploy.BucketDeployment(this, 'DeployWebsite', {
      sources: [s3deploy.Source.asset(path.join(__dirname, '..', 'test', 'sample-website'))],
      destinationBucket: websiteBucket,

      // 在上傳後自動清除 CloudFront 快取
      // 注意：超過 1000 個路徑的 invalidation 會產生費用
      distribution: distribution,
      distributionPaths: ['/*'],
    });

    // 步驟 5: 輸出重要資訊
    // 這些輸出會在部署完成後顯示，方便測試
    new cdk.CfnOutput(this, 'BucketName', {
      value: websiteBucket.bucketName,
      description: 'S3 Bucket 名稱',
    });

    new cdk.CfnOutput(this, 'DistributionDomainName', {
      value: distribution.distributionDomainName,
      description: 'CloudFront Distribution 網址',
    });

    new cdk.CfnOutput(this, 'WebsiteURL', {
      value: `https://${distribution.distributionDomainName}`,
      description: '完整網站 URL（複製此連結在瀏覽器中開啟）',
    });
  }
}
