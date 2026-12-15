// Só dígitos (centavos) -> "1.234,56"
export const mascararValor = (texto) => {
    const digitos = String(texto || '').replace(/\D/g, '').slice(0, 9);
    if (!digitos) return '';
    return (parseInt(digitos, 10) / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};
export const valorParaNumero = (texto) => {
    const digitos = String(texto || '').replace(/\D/g, '');
    return digitos ? parseInt(digitos, 10) / 100 : 0;
};
export const numeroParaValor = (n) => mascararValor(String(Math.round((Number(n) || 0) * 100)));
