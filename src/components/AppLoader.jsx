import React from 'react';
import './Loader.css';

export default function AppLoader() {
    return (
        <div className="app-loader-wrapper">
            <div className="spinner-sketch"></div>
            <p className="app-loader-text">拼命加载数字衣橱中...</p>
        </div>
    );
}
