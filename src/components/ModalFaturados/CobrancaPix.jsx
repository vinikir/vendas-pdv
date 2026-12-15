import React, { useEffect, useRef, useState } from 'react';
import moment from 'moment';
import api from '../../connection/connection';
import { mascararValor, numeroParaValor, valorParaNumero } from './valores';

const INTERVALO_CONSULTA = 5000;

// Gera um Pix do Mercado Pago para o faturado; a baixa é automática quando o cliente paga.
const CobrancaPix = ({ faturado, onPago }) => {
    const [valor, setValor] = useState(numeroParaValor(faturado.aberto));
    const [cobranca, setCobranca] = useState(null);
    const [status, setStatus] = useState('pendente');
    const [gerando, setGerando] = useState(false);
    const [copiado, setCopiado] = useState(false);
    const [erro, setErro] = useState('');
    const campoCodigo = useRef(null);
    const aoPagar = useRef(onPago);
    aoPagar.current = onPago;

    const cobrancaId = cobranca?.id;
    const valorCobrado = cobranca?.valor;
    const acompanhando = Boolean(cobrancaId) && (status === 'pendente' || status === 'baixando');

    useEffect(() => {
        if (!acompanhando) return undefined;
        let ativo = true;
        let tempo;
        const consultar = async () => {
            try {
                const res = await api.get(`/faturados/cobranca-pix/${cobrancaId}`);
                if (!ativo) return;
                const situacao = res.data.valor;
                setStatus(situacao.status);
                if (situacao.status === 'paga') {
                    aoPagar.current(valorCobrado, situacao.faturado);
                    return;
                }
            } catch (e) {
                // Falha passageira: tenta de novo. O servidor dá a baixa mesmo com a tela fechada.
            }
            if (ativo) tempo = setTimeout(consultar, INTERVALO_CONSULTA);
        };
        tempo = setTimeout(consultar, INTERVALO_CONSULTA);
        return () => { ativo = false; clearTimeout(tempo); };
    }, [acompanhando, cobrancaId, valorCobrado]);

    const gerar = async () => {
        const v = valorParaNumero(valor);
        if (v <= 0) return setErro('Informe o valor.');
        setGerando(true);
        setErro('');
        try {
            const res = await api.post(`/faturados/${faturado._id}/cobranca-pix`, { valor: v });
            setStatus('pendente');
            setCobranca(res.data.valor);
        } catch (e) {
            setErro(e.response?.data?.valor || 'Não foi possível gerar a cobrança. Tente novamente.');
        } finally {
            setGerando(false);
        }
    };

    const copiar = async () => {
        setErro('');
        try {
            await navigator.clipboard.writeText(cobranca.copiaECola);
            setCopiado(true);
        } catch (e) {
            campoCodigo.current?.select();
            setErro('Não foi possível copiar. O código está selecionado: use Ctrl+C.');
        }
    };

    if (!cobranca) {
        return (
            <>
                <p className="aos-dica">
                    Gera um QR Code para mandar ao cliente. Quando ele pagar, o faturado recebe a baixa sozinho.
                    O Mercado Pago pode cobrar taxa, que entra como despesa.
                </p>
                <div className="aos-grid">
                    <div className="aos-campo">
                        <label htmlFor="fat-cob-valor">Valor</label>
                        <input id="fat-cob-valor" type="text" inputMode="numeric" value={valor} onChange={(e) => setValor(mascararValor(e.target.value))} autoFocus />
                    </div>
                </div>
                {erro && <div className="aos-erro">{erro}</div>}
                <button type="button" className="aos-btn-primario" onClick={gerar} disabled={gerando}>
                    {gerando ? 'Gerando...' : 'Gerar cobrança'}
                </button>
            </>
        );
    }

    return (
        <div className="fat-cobranca">
            <img src={cobranca.qrCodeBase64} alt="QR Code da cobrança" />
            <div>
                <p className="aos-dica" role="status">
                    {status === 'conferir' && 'O Pix caiu, mas não cabe no que está em aberto e não foi lançado. Confira o faturado.'}
                    {status === 'encerrada' && 'Esta cobrança venceu ou foi cancelada. Gere outra.'}
                    {(status === 'pendente' || status === 'baixando') && `Aguardando pagamento. Vale até ${moment(cobranca.expiraEm).format('DD/MM/YYYY')}. Pode fechar: a baixa acontece sozinha.`}
                </p>
                <textarea ref={campoCodigo} aria-label="Código copia e cola" value={cobranca.copiaECola} readOnly rows={4} onFocus={(e) => e.target.select()} />
                {erro && <div className="aos-erro">{erro}</div>}
                {status === 'pendente' && (
                    <div className="fat-modos">
                        <a className="aos-btn-primario" href={cobranca.whatsapp} target="_blank" rel="noopener noreferrer">Enviar no WhatsApp</a>
                        <button type="button" onClick={copiar}>{copiado ? 'Copiado!' : 'Copiar código'}</button>
                    </div>
                )}
                {status === 'encerrada' && (
                    <button type="button" className="aos-btn-primario" onClick={() => setCobranca(null)}>Gerar outra</button>
                )}
            </div>
        </div>
    );
};

export default CobrancaPix;
