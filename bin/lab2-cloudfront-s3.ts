#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { CloudFrontS3Stack } from '../lib/cloudfront-s3-stack';

// 建立 CDK App
const app = new cdk.App();

// 實例化 CloudFront + S3 Stack
// 部署到 us-west-2 region
new CloudFrontS3Stack(app, 'CloudFrontS3Stack', {
  env: {
    // 從環境變數讀取 AWS 帳號 ID
    // 或使用 CDK_DEFAULT_ACCOUNT 環境變數
    account: process.env.CDK_DEFAULT_ACCOUNT,

    // 指定部署區域為 us-west-2
    region: 'us-west-2',
  },

  // Stack 描述
  description: 'AWS Training Lab 2: CloudFront Distribution with S3 Origin',

  // 加上標籤方便管理
  tags: {
    Project: 'AWS-Training',
    Lab: 'Lab2-CloudFront-S3',
    Environment: 'Training',
  },
});
