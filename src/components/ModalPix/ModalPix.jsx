import React, { useEffect, useRef, useState } from 'react';
import api from '../../connection/connection';
import './ModalPix.css';

const formatarReais = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Aparece depois da venda com Pix: pergunta se quer gerar e mostra QR Code + copia e cola.
const ModalPix = ({ valor, onClose }) => {
    const [pix, setPix] = useState(null);
    const [gerando, setGerando] = useState(false);
    const [erro, setErro] = useState('');
    const [copiado, setCopiado] = useState(false);
    const campoCodigo = useRef(null);

    useEffect(() => {
        if (!copiado) return undefined;
        const tempo = setTimeout(() => setCopiado(false), 2500);
        return () => clearTimeout(tempo);
    }, [copiado]);

    const gerar = async () => {
        setGerando(true);
        setErro('');
        try {
            const res = await api.post('pagamento/pix/copia-cola', { valor });
            setPix(res.data.valor);
        } catch (e) {
            setErro(e.response?.data?.valor || 'Não foi possível gerar o Pix. Tente novamente.');
        } finally {
            setGerando(false);
        }
    };

    const copiar = async () => {
        setErro('');
        try {
            await navigator.clipboard.writeText(pix.copiaECola);
            setCopiado(true);
        } catch (e) {
            // Navegador bloqueou a área de transferência: deixa o código selecionado.
            campoCodigo.current?.select();
            setErro('Não foi possível copiar. O código está selecionado: use Ctrl+C.');
        }
    };

    return (
        <div className="nota-overlay">
            <div className="nota-modal pix-modal" role="dialog" aria-modal="true" aria-labelledby="pix-titulo">
                <h3 id="pix-titulo">{pix ? 'Pix da venda' : 'Pagamento em Pix'}</h3>
                <div className="pix-valor">{formatarReais(valor)}</div>

                {!pix && <p>Deseja gerar o QR Code e o código copia e cola?</p>}

                {pix && (
                    <>
                        <img className="pix-qrcode" src={pix.qrCodeBase64} alt="QR Code do Pix" />
                        <label className="pix-label" htmlFor="pix-codigo">Copia e cola</label>
                        <textarea
                            id="pix-codigo"
                            ref={campoCodigo}
                            className="pix-codigo"
                            value={pix.copiaECola}
                            readOnly
                            rows={4}
                            onFocus={(e) => e.target.select()}
                        />
                    </>
                )}

                {erro && <div className="pix-erro" role="alert">{erro}</div>}

                <div className="nota-botoes">
                    <button className="nota-btn-nao" onClick={onClose} disabled={gerando}>
                        {pix ? 'Fechar' : 'Não'}
                    </button>
                    {pix ? (
                        <button className="nota-btn-sim" onClick={copiar}>
                            {copiado ? 'Copiado!' : 'Copiar código'}
                        </button>
                    ) : (
                        <button className="nota-btn-sim" onClick={gerar} disabled={gerando} autoFocus>
                            {gerando ? 'Gerando...' : 'Sim, gerar Pix'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ModalPix;
