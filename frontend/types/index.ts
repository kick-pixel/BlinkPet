// 定义后端 API 返回的宠物生成数据结构
export interface PetGenData {
    width: number;
    height: number;
    palette: number[][];
    frameCount: number;
    frames: number[][]; // 多帧像素数组
}

// 可扩展的其他共享类型
export interface PetAccount {
    hunger: number;
    happiness: number;
    hygiene: number;
    stage: number;
}
