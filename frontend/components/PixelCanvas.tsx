"use client";

import { useEffect, useRef, useState } from "react";

/**
 * PixelCanvas 组件属性定义
 */
interface PixelCanvasProps {
    width?: number;      // 逻辑宽度 (例如 32)
    height?: number;     // 逻辑高度 (例如 32)
    palette: number[][]; // 调色板: [R, G, B][] 数组
    frames: number[][];  // 多帧像素数据: 每个元素是一个颜色索引数组
    scale?: number;      // 缩放倍率 (例如 10x，即一个逻辑像素占10屏幕像素)
    fps?: number;        // 动画帧率 (Frames Per Second)
}

/**
 * PixelCanvas 组件
 * 用于渲染像素艺术并支持多帧动画播放
 */
export default function PixelCanvas({
    width = 32,
    height = 32,
    palette,
    frames,
    scale = 10,
    fps = 2,
}: PixelCanvasProps) {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [currentFrame, setCurrentFrame] = useState(0);

    // --- 动画循环 ---
    useEffect(() => {
        // 如果只有一帧或没有数据，不需要定时器
        if (frames.length <= 1) return;

        const interval = setInterval(() => {
            // 循环切换帧索引
            setCurrentFrame((prev) => (prev + 1) % frames.length);
        }, 1000 / fps);

        return () => clearInterval(interval);
    }, [frames, fps]);

    // --- 渲染逻辑 ---
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // 1. 清空画布
        ctx.clearRect(0, 0, width * scale, height * scale);

        // 2. 关闭图像平滑处理，保持像素风格的锯齿感
        ctx.imageSmoothingEnabled = false;

        // 3. 获取当前帧数据
        const frameData = frames[currentFrame];
        if (!frameData) return;

        // 4. 遍历像素数据并绘制
        for (let i = 0; i < frameData.length; i++) {
            const colorIndex = frameData[i];

            // 索引 0 约定为透明色，跳过绘制
            if (colorIndex === 0) continue;

            const color = palette[colorIndex];
            if (!color) continue; // 防御：索引超出调色板范围

            // 计算屏幕坐标
            const x = (i % width) * scale;
            const y = Math.floor(i / width) * scale;

            // 设置颜色并填充矩形
            ctx.fillStyle = `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
            ctx.fillRect(x, y, scale, scale);
        }

    }, [currentFrame, frames, palette, scale, width, height]);

    return (
        <canvas
            ref={canvasRef}
            width={width * scale}
            height={height * scale}
            className="border border-neutral-200 dark:border-neutral-800 rounded-md bg-neutral-50 dark:bg-neutral-900"
            style={{
                imageRendering: "pixelated", // CSS 属性确保浏览器不模糊像素
            }}
        />
    );
}
