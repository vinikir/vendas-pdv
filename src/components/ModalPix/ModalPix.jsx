import React, { useEffect, useRef, useState } from 'react';
import api from '../../connection/connection';
import './ModalPix.css';

const formatarReais = (valor) => Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const formatarHora = (data) => new Date(data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const INTERVALO_CONSULTA = 5000;

// Aparece depois da venda com Pix: pergunta se quer gerar, mostra QR Code + copia e cola e
// avisa quando o pagamento cai. Referência é o número da venda ou da OS.
const ModalPix = ({ valor, referencia, onClose }) => {
    const [pix, setPix] = useState(null);
    const [gerando, setGerando] = useState(false);
    const [erro, setErro] = useState('');
    const [copiado, setCopiado] = useState(false);
    const [situacao, setSituacao] = useState({ status: 'aguardando' });
    const [semConsulta, setSemConsulta] = useState(false);
    const [confirmando, setConfirmando] = useState(false);
    const campoCodigo = useRef(null);
    const esperaId = pix?.esperaId;
    const pago = situacao.status === 'confirmado';

    useEffect(() => {
        if (!esperaId || pago) return undefined;
        let ativo = true;
        let tempo;
        const consultar = async () => {
            try {
                const res = await api.get(`pagamento/pix/espera/${esperaId}`);
                if (!ativo) return;
                setSituacao(res.data.valor);
                setSemConsulta(false);
            } catch (e) {
                if (ativo) setSemConsulta(true);
            }
            if (ativo) tempo = setTimeout(consultar, INTERVALO_CONSULTA);
        };
        tempo = setTimeout(consultar, INTERVALO_CONSULTA);
        return () => { ativo = false; clearTimeout(tempo); };
    }, [esperaId, pago]);

    useEffect(() => {
        if (!copiado) return undefined;
        const tempo = setTimeout(() => setCopiado(false), 2500);
        return () => clearTimeout(tempo);
    }, [copiado]);

    const gerar = async () => {
        setGerando(true);
        setErro('');
        try {
            const res = await api.post('pagamento/pix/copia-cola', { valor, referencia });
            setPix(res.data.valor);
        } catch (e) {
            setErro(e.response?.data?.valor || 'Não foi possível gerar o Pix. Tente novamente.');
        } finally {
            setGerando(false);
        }
    };

    const confirmar = async (pagamentoId) => {
        setConfirmando(true);
        setErro('');
        try {
            const res = await api.post(`pagamento/pix/espera/${esperaId}/confirmar`, { pagamentoId });
            setSituacao(res.data.valor);
            if (res.data.valor.status !== 'confirmado') setErro('Este Pix já confirmou outra venda.');
        } catch (e) {
            setErro(e.response?.data?.valor || 'Não foi possível confirmar o Pix. Tente novamente.');
        } finally {
            setConfirmando(false);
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

                {pago && <div className="pix-situacao pago" role="status">Pix recebido às {formatarHora(situacao.aprovadoEm)}</div>}

                {pix && !pago && (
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
                        {situacao.status === 'escolher' ? (
                            <div className="pix-situacao" role="status">
                                <p>Caiu Pix deste valor, mas pode ser de outra venda. Confira com o cliente e escolha:</p>
                                {situacao.candidatos.map((c) => (
                                    <button key={c.id} type="button" onClick={() => confirmar(c.id)} disabled={confirmando}>
                                        É o Pix das {formatarHora(c.aprovadoEm)}
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="pix-situacao" role="status">
                                {!esperaId || semConsulta
                                    ? 'Sem confirmação automática agora. Confira o recebimento no Mercado Pago.'
                                    : 'Aguardando pagamento...'}
                            </div>
                        )}
                    </>
                )}

                {erro && <div className="pix-erro" role="alert">{erro}</div>}

                <div className="nota-botoes">
                    <button className="nota-btn-nao" onClick={onClose} disabled={gerando}>
                        {pago ? 'Continuar' : pix ? 'Fechar' : 'Não'}
                    </button>
                    {pago ? null : pix ? (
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
